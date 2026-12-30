import type { Contact } from '../contacts/types.ts';
import { fileWrites } from '../history/fileWrites.ts';
import type { Restore } from '../history/restores.ts';
import { restores } from '../history/restores.ts';
import { contactsWrites } from '../identity/contactsWrites.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { vault } from '../identity/vault.ts';
import { data } from '../storage/data.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { kv } from '../storage/kv.ts';
import type { ChosenChats } from './chooseChats.ts';
import { isKeptSpeech } from './isKeptSpeech.ts';
import { messagesByTime } from './messagesByTime.ts';
import { placeContents } from './placeContents.ts';
import type { BackupText } from './readText.ts';
import { restoredInfo } from './restoredInfo.ts';

// Saves the text of a backup in one write: the restored chats take the place of those in `replaced`, their files point
// to their content, here or still to come, and what is to come is noted (see restores). All of it or nothing. It runs
// in the queue of the files being saved, so no content it finds here is deleted meanwhile.
export const saveText = (
  text: BackupText,
  { messages, contents }: ChosenChats,
  contacts: Contact[],
  replaced: Set<string>,
): Promise<void> => fileWrites(async () => {
  const { info, pins } = text;
  const placed = placeContents(contents, text.contents);
  const toCome: Restore = {
    at: info.createdAt,
    ...(info.map === undefined ? {} : { map: true }),
    contents: placed.filter(({ here }) => !here).map(({ number, row }) => [number, row.id]),
  };

  // What is said in them, unless this device knows that already.
  const said = await Promise.all(placed.map(async ({ number, row, here }): Promise<Change[]> => {
    const speech = text.speech.get(number);
    const known = here ? await data.speech(row.id) : null;

    return speech && !(known && isKeptSpeech(known)) ? [{ type: ChangeType.PutSpeech, blob: row.id, speech }] : [];
  }));

  await data.write([
    ...[...replaced].map((chat): Change => ({ type: ChangeType.DeleteChat, chat })),
    ...messagesByTime(messages),
    ...[...messages].map(([chat, list]) => restoredInfo(chat, list, pins.get(chat))),
    ...placed.flatMap(({ row, files }): Change[] => [
      { type: ChangeType.PutBlob, blob: row },
      ...files.map(({ chat, id }): Change => ({
        type: ChangeType.Attach,
        attachment: { chat, message: id, blob: row.id },
      })),
    ]),
    ...said.flat(),
    ...contactsWrites(contacts),
    restores.adding(info.id, toCome),
  ]);

  // A new identity (restoring on the setup screen) becomes real only now.
  if (vault.meta) {
    await kv.set(STORAGE_KEYS.meta, vault.meta);
  }
});

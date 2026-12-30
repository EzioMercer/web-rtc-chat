import { chatOf } from '../chat/chatOf.ts';
import type { ChatState } from '../chat/types.ts';
import { NOTES_KEY } from '../chat/config.ts';
import { shownName } from '../contacts/shownName.ts';
import type { Contact } from '../contacts/types.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { historySaver } from '../history/historySaver.ts';
import type { ProfileState } from '../profile/types.ts';
import { now } from '../time/now.ts';
import { collectChat } from './collectChat.ts';
import { SPEECH_PER_RECORD } from './config.ts';
import { type JsonRecord, jsonRecord } from './jsonRecord.ts';
import { type CollectedContent, numberContents } from './numberContents.ts';
import { ourKey } from './ourKey.ts';
import { RecordType } from './RecordType.ts';
import { slices } from './slices.ts';
import { snapshotContents } from './snapshotContents.ts';
import type { BackupChat, BackupInfo, ChatChoice, ContactRecord, SpeechRecord } from './types.ts';

export type BackupSource = {
  contacts: Contact[];
  // What the store has of each chat: its pins, and what is loaded of it (see readSavedChat).
  loaded: ChatState;
  // The chats to back up, in order, and whether with media.
  choices: ChatChoice[];
  // What our contacts see of us.
  profile: ProfileState;
  tellSeen: boolean;
};

export type CollectedBackup = {
  info: BackupInfo;
  contacts: ContactRecord[];
  // Every chat's records, then what is said in their files.
  chats: JsonRecord[];
  contents: CollectedContent[];
};

// Everything of a backup but the files' bytes, as it is at one moment: `take` gives what the store has then. It is
// read in the queue that saves chats, once everything waiting is saved, so nothing changes in the saved chats
// meanwhile: what is written, comes, is edited or deleted from then on isn't in the backup. The files' contents it
// names are held until the backup is done, also when their message is deleted meanwhile (see snapshotContents). All of
// it is kept zipped in memory (text is small): a slow disk never holds up the saving of chats.
export const collectBackup = async (take: () => BackupSource): Promise<CollectedBackup> => {
  const { contents, ...text } = await historySaver.read(async () => {
    const { contacts, loaded, choices, profile, tellSeen } = take();
    const createdAt = now();
    const people = choices.flatMap((choice) => {
      const contact = contacts.find(({ id }) => id === choice.id);

      return contact ? [{ choice, contact }] : [];
    });
    const notes = choices.find(({ id }) => id === NOTES_KEY);
    const chosen = [...(notes ? [notes] : []), ...people.map(({ choice }) => choice)];
    const contents = numberContents(snapshotContents(chosen.filter(({ media }) => media).map(({ id }) => id)));
    const records: ContactRecord[] = await Promise.all(people.map(async ({ contact }) => ({
      contact,
      key: await ourKey(contact.id),
    })));
    const chats: JsonRecord[] = [];
    const sizes = new Map<string, Omit<BackupChat, 'id' | 'name'>>();

    for (const choice of chosen) {
      const chat = await collectChat(choice, chatOf(loaded, choice.id), contents);

      chat.records.forEach(record => chats.push(record));
      sizes.set(choice.id, chat.size);
    }

    for (const part of slices(await contents.speech(), SPEECH_PER_RECORD)) {
      const record: SpeechRecord = { speech: part };

      chats.push(await jsonRecord(RecordType.Speech, record));
    }

    const info: BackupInfo = {
      id: bytesToB64(randomBytes(16)),
      createdAt,
      textBytes: chats.reduce((sum, { plain }) => sum + plain.length, 0),
      chats: people.map(({ contact }) => ({
        id: contact.id,
        name: shownName(contact),
        ...sizes.get(contact.id) as Omit<BackupChat, 'id' | 'name'>,
      })),
      ...(notes ? { notes: sizes.get(NOTES_KEY) } : {}),
      profile,
      tellSeen,
    };

    return { info, contacts: records, chats, contents };
  });

  return { ...text, contents: await contents.list() };
};

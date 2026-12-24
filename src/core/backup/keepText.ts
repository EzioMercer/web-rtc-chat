import { newChat } from '../chat/newChat.ts';
import type { ChatState } from '../chat/types.ts';
import { waitingOf } from '../chat/waitingOf.ts';
import { detachFiles } from '../history/detachFiles.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { fromStored } from '../history/fromStored.ts';
import { keepPins } from '../history/keepPins.ts';
import { restores } from '../history/restores.ts';
import { now } from '../time/now.ts';
import type { ChosenChats } from './chooseChats.ts';
import { placeContents } from './placeContents.ts';
import type { BackupText } from './readText.ts';

// The text of a backup for a temporary identity, which keeps everything in memory: the restored chats for the store
// (in place of those in `replaced`), and what files are still to come. Takes no time, so all of it or nothing.
export const keepText = (
  text: BackupText,
  { messages, contents }: ChosenChats,
  replaced: Set<string>,
): ChatState => {
  const kept: ChatState = {};

  replaced.forEach(chat => detachFiles(chat, fileIndex.filesOf(chat)));

  const placed = placeContents(contents, text.contents);

  placed.forEach(({ row, files }) => files.forEach(({ chat, id }) => fileIndex.attach(chat, id, row, true)));
  restores.add(text.info.id, {
    at: text.info.createdAt,
    contents: placed.map(({ number, row }) => [number, row.id]),
  });

  messages.forEach((list, chat) => {
    const restored = list.map(fromStored);

    if (restored.length) {
      kept[chat] = {
        ...newChat(),
        messages: restored,
        waiting: waitingOf(restored, now()),
        pins: keepPins(text.pins.get(chat), list),
      };
    }
  });

  return kept;
};

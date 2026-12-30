import { newChat } from '../chat/newChat.ts';
import { type ChatState, MessageKind } from '../chat/types.ts';
import { waitingOf } from '../chat/waitingOf.ts';
import { detachFiles } from '../history/detachFiles.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { fromStored } from '../history/fromStored.ts';
import { keepPins } from '../history/keepPins.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';
import { restores } from '../history/restores.ts';
import { memorySpeech } from '../speech/memorySpeech.ts';
import type { SpeechRow } from '../speech/types.ts';
import { unpackSpeech } from '../speech/unpackSpeech.ts';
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

  replaced.forEach((chat) => {
    detachFiles(chat, fileIndex.filesOf(chat));
    [...memorySpeech.keys()].filter(key => key.startsWith(memoryFileKey(chat, '')))
      .forEach(key => memorySpeech.delete(key));
  });

  const placed = placeContents(contents, text.contents);

  placed.forEach(({ row, files }) => files.forEach(({ chat, id }) => fileIndex.attach(chat, id, row, true)));
  restores.add(text.info.id, {
    at: text.info.createdAt,
    contents: placed.map(({ number, row }) => [number, row.id]),
  });

  // What is said in the files, which here is only in their messages.
  const said = new Map<string, SpeechRow>();

  contents.forEach((files, number) => {
    const speech = text.speech.get(number);

    if (speech) {
      files.forEach(({ chat, id }) => {
        said.set(memoryFileKey(chat, id), speech);
        memorySpeech.set(memoryFileKey(chat, id), { ...speech, data: '' });
      });
    }
  });

  messages.forEach((list, chat) => {
    const restored = list.map((stored) => {
      const message = fromStored(stored);
      const data = said.get(memoryFileKey(chat, message.id))?.data;
      const speech = data ? unpackSpeech(data) : null;

      return speech && message.kind === MessageKind.File ? { ...message, speech } : message;
    });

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

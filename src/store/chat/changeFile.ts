import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, type FileMessage, MessageKind } from '../../core/chat/types.ts';
import { track } from './track.ts';

// A file of chat `key` changes: it may need nothing more after (see track). Nothing happens if it isn't there.
export const changeFile = (state: ChatState, key: string, id: string, change: (file: FileMessage) => void) => {
  const chat = state[key];
  const file = messageById(chat?.messages, id);

  if (file?.kind === MessageKind.File) {
    change(file);
    track(chat, file);
  }
};

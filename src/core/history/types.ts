import type { DeletedMessage, FileMessage, LocationMessage, Message, TextMessage } from '../../store/chat/types.ts';

// A message as saved (as JSON, one row each: see writeMessages), without what only matters while a file travels
// (its object URL and progress).
export type StoredMessage = TextMessage | LocationMessage | DeletedMessage
  | Omit<FileMessage, 'url' | 'transferred' | 'packed'>;

// A chat as it is saved: its messages and its waiting list (see ChatState.waiting), always written together.
export type ChatSnapshot = {
  messages: Message[];
  waiting: string[];
};

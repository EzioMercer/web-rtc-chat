import type { DeletedMessage, FileMessage, LocationMessage, Message, TextMessage, Unread } from '../chat/types.ts';

// A message as saved (as JSON, one row each: see writeMessages), without what only matters in this tab: whether the
// open connection took it (`sent`), and a file's object URL and progress.
export type StoredMessage = Omit<TextMessage, 'sent'> | Omit<LocationMessage, 'sent'> | DeletedMessage
  | Omit<FileMessage, 'url' | 'transferred' | 'packed'>;

// A chat as it is saved: its messages, its waiting list (see ChatState.waiting) and what is unread in it, always
// written together.
export type ChatSnapshot = {
  messages: Message[];
  waiting: string[];
  unread: Unread | undefined;
};

// A chat's own record, beside its messages (see ChatInfoRow): what isn't any one message's. Missing parts are empty.
export type StoredChatInfo = {
  waiting?: string[];
  unread?: Unread;
};

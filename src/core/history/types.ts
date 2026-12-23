import type {
  DeletedMessage,
  FileMessage,
  LocationMessage,
  Message,
  Pins,
  TextMessage,
  Unread,
} from '../chat/types.ts';

// A message as saved (as JSON, one row each: see writeMessages), without what only matters in this tab: whether the
// open connection took it (`sent`), and a file's object URL and progress.
export type StoredMessage = Omit<TextMessage, 'sent'> | Omit<LocationMessage, 'sent'> | DeletedMessage
  | Omit<FileMessage, 'url' | 'transferred' | 'packed'>;

// A chat as it is saved: its loaded messages, its waiting list (see ChatState.waiting), what is unread in it, its
// pins (see Pins) and which of their messages we still tell them we have seen (see ChatState.telling), always written
// together; `gaps` says where loaded messages aren't next to each other (see ChatState.gaps).
export type ChatSnapshot = {
  messages: Message[];
  waiting: string[];
  unread: Unread | undefined;
  pins: Pins | undefined;
  telling: string[] | undefined;
  gaps: string[];
};

// A chat's own record, beside its messages (see ChatInfoRow): what isn't any one message's. Missing parts are empty.
export type StoredChatInfo = {
  waiting?: string[];
  unread?: Unread;
  pins?: Pins;
  telling?: string[];
};

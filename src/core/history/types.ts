import type {
  Chat,
  DeletedMessage,
  FileMessage,
  LocationMessage,
  TextMessage,
} from '../chat/types.ts';

// A message as saved (as JSON, one row each: see writeMessages), without what only matters in this tab: whether the
// open connection took it (`sent`), and a file's object URL and progress.
export type StoredMessage = Omit<TextMessage, 'sent'> | Omit<LocationMessage, 'sent'> | DeletedMessage
  | Omit<FileMessage, 'url' | 'transferred' | 'packed' | 'speech'>;

// A chat's own record, beside its messages (see ChatInfoRow): what of it isn't any one message's. Empty parts are left
// out.
export type StoredChatInfo = Partial<Pick<Chat, 'waiting' | 'unread' | 'pins' | 'telling'>>;

// A content to be read piece by piece: piece `n` is FILE_CHUNK bytes, the last one shorter.
export type Pieces = { size: number; read: (n: number) => Promise<Uint8Array<ArrayBuffer>> };

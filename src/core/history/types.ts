import type { DeletedMessage, FileMessage, LocationMessage, TextMessage } from '../../store/chat/types.ts';

// A message as saved (as JSON, one row each: see writeMessages), without what only matters while a file travels
// (its object URL and progress).
export type StoredMessage = TextMessage | LocationMessage | DeletedMessage
  | Omit<FileMessage, 'url' | 'transferred' | 'packed'>;

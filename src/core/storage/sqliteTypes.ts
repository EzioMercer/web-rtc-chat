import type { Shelf } from '../chat/Shelf.ts';
import type { BlobRow, Change, ChatInfoRow, MessageRow, SavedAttachment, ValueName } from './engineTypes.ts';

// What the page asks the SQLite worker (see sqliteWorker). Sent as numbers between the page and the worker only.
export enum SqliteOp {
  Open = 0,
  Value = 1,
  Chats = 2,
  LastMessages = 3,
  Attachments = 4,
  Blobs = 5,
  MapPieceIds = 6,
  MapPiece = 7,
  Write = 8,
  Close = 9,
  Wipe = 10,
  ChatInfo = 11,
  MessagesBefore = 12,
  MessagesAfter = 13,
  MessagesById = 14,
  MessageFrom = 15,
  MessageCount = 16,
  ShelfBefore = 17,
  Thumb = 18,
  ShelfAfter = 19,
  ShelfCount = 20,
}

export type SqliteRequest =
  | { op: SqliteOp.Open; key: string }
  | { op: SqliteOp.Value; name: ValueName }
  | { op: SqliteOp.Chats }
  | { op: SqliteOp.LastMessages; chat: string; limit: number }
  | { op: SqliteOp.MessagesBefore; chat: string; pos: number; limit: number }
  | { op: SqliteOp.MessagesAfter; chat: string; pos: number | null; limit: number }
  | { op: SqliteOp.ShelfBefore; chat: string; shelf: Shelf; pos: number | null; limit: number }
  | { op: SqliteOp.ShelfAfter; chat: string; shelf: Shelf; pos: number | null; limit: number }
  | { op: SqliteOp.ShelfCount; chat: string; shelf: Shelf; after: number; before: number | null }
  | { op: SqliteOp.MessagesById; chat: string; ids: string[] }
  | { op: SqliteOp.MessageFrom; chat: string; at: number }
  | { op: SqliteOp.MessageCount; chat: string }
  | { op: SqliteOp.Attachments }
  | { op: SqliteOp.Blobs }
  | { op: SqliteOp.Thumb; blob: string }
  | { op: SqliteOp.MapPieceIds }
  | { op: SqliteOp.MapPiece; id: string }
  | { op: SqliteOp.Write; changes: Change[] }
  | { op: SqliteOp.Close }
  | { op: SqliteOp.Wipe }
  | { op: SqliteOp.ChatInfo };

export type SqliteAnswer = null | number | string | string[] | MessageRow | MessageRow[] | ChatInfoRow[]
  | SavedAttachment[] | BlobRow[]
  | Uint8Array<ArrayBuffer> | { persistent: boolean };

export type SqliteMessage = { id: number; request: SqliteRequest };

// `code`: SQLite's result code, when it gave one.
export type SqliteReply = { id: number; answer: SqliteAnswer } | { id: number; error: string; code?: number };

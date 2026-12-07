import type { Attachment, BlobRow, Change, ChatInfoRow, MessageRow, ValueName } from './engineTypes.ts';

// What the page asks the SQLite worker (see sqliteWorker). Sent as numbers between the page and the worker only.
export enum SqliteOp {
  Open = 0,
  Value = 1,
  Chats = 2,
  Messages = 3,
  Attachments = 4,
  Blobs = 5,
  MapPieceIds = 6,
  MapPiece = 7,
  Write = 8,
  Close = 9,
  Wipe = 10,
  ChatInfo = 11,
}

export type SqliteRequest =
  | { op: SqliteOp.Open; key: string }
  | { op: SqliteOp.Value; name: ValueName }
  | { op: SqliteOp.Chats }
  | { op: SqliteOp.Messages; chat: string }
  | { op: SqliteOp.Attachments }
  | { op: SqliteOp.Blobs }
  | { op: SqliteOp.MapPieceIds }
  | { op: SqliteOp.MapPiece; id: string }
  | { op: SqliteOp.Write; changes: Change[] }
  | { op: SqliteOp.Close }
  | { op: SqliteOp.Wipe }
  | { op: SqliteOp.ChatInfo };

export type SqliteAnswer = null | number | string | string[] | MessageRow[] | ChatInfoRow[] | Attachment[] | BlobRow[]
  | Uint8Array<ArrayBuffer> | { persistent: boolean };

export type SqliteMessage = { id: number; request: SqliteRequest };

// `code`: SQLite's result code, when it gave one.
export type SqliteReply = { id: number; answer: SqliteAnswer } | { id: number; error: string; code?: number };

import type { Attachment, BlobRow, Change, MessageRow, ValueName } from './engineTypes.ts';

// What the page asks the SQLite worker (see sqliteWorker). Sent as numbers between the page and the worker only.
export enum SqliteOp {
  Open = 0,
  Value = 1,
  Chats = 2,
  Messages = 3,
  Attachments = 4,
  Blobs = 5,
  PieceOwners = 6,
  Piece = 7,
  MapPieceIds = 8,
  MapPiece = 9,
  Write = 10,
  PutPieces = 11,
  DeletePieces = 12,
  Close = 13,
  Wipe = 14,
  PieceCount = 15,
}

export type SqliteRequest =
  | { op: SqliteOp.Open; key: string }
  | { op: SqliteOp.Value; name: ValueName }
  | { op: SqliteOp.Chats }
  | { op: SqliteOp.Messages; chat: string }
  | { op: SqliteOp.Attachments }
  | { op: SqliteOp.Blobs }
  | { op: SqliteOp.PieceOwners }
  | { op: SqliteOp.Piece; blob: string; n: number }
  | { op: SqliteOp.PieceCount; blob: string }
  | { op: SqliteOp.MapPieceIds }
  | { op: SqliteOp.MapPiece; id: string }
  | { op: SqliteOp.Write; changes: Change[] }
  | { op: SqliteOp.PutPieces; blob: string; first: number; pieces: Uint8Array<ArrayBuffer>[] }
  | { op: SqliteOp.DeletePieces; blobs: string[] }
  | { op: SqliteOp.Close }
  | { op: SqliteOp.Wipe };

export type SqliteAnswer = null | number | string | string[] | MessageRow[] | Attachment[] | BlobRow[]
  | Uint8Array<ArrayBuffer> | { persistent: boolean };

export type SqliteMessage = { id: number; request: SqliteRequest };

// `code`: SQLite's result code, when it gave one.
export type SqliteReply = { id: number; answer: SqliteAnswer } | { id: number; error: string; code?: number };

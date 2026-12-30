import type { Shelf } from '../chat/Shelf.ts';
import type { SearchScope } from '../search/SearchScope.ts';
import type { Found } from '../search/types.ts';
import type { SpeechRow } from '../speech/types.ts';
import type {
  BlobRow,
  Change,
  ChatInfoRow,
  MessageRow,
  SavedAttachment,
  SpeechCount,
  UnwrittenRow,
  ValueName,
} from './engineTypes.ts';
import type { StorePlace } from './StorePlace.ts';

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
  ChatInfo = 10,
  MessagesBefore = 11,
  MessagesAfter = 12,
  MessagesById = 13,
  MessageFrom = 14,
  MessageCount = 15,
  ShelfBefore = 16,
  Thumb = 17,
  ShelfAfter = 18,
  ShelfCount = 19,
  Search = 20,
  SearchChat = 21,
  StopSearch = 22,
  Speech = 23,
  Unwritten = 24,
  SpeechCounts = 25,
  SpeechLanguages = 26,
}

export type SqliteRequest =
  // `fresh`: a new database; otherwise one must be there.
  | { op: SqliteOp.Open; key: string; place: StorePlace; fresh: boolean }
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
  | { op: SqliteOp.Search; typed: string; scope: SearchScope; limit: number }
  | { op: SqliteOp.SearchChat; chat: string; typed: string; scope: SearchScope; limit: number }
  // Nobody waits any more for the search that has the same number as this message. Not answered itself.
  | { op: SqliteOp.StopSearch }
  | { op: SqliteOp.Attachments }
  | { op: SqliteOp.Blobs }
  | { op: SqliteOp.Thumb; blob: string }
  | { op: SqliteOp.Speech; blob: string }
  | { op: SqliteOp.Unwritten; languages: string[]; videos: boolean; before: number | null; limit: number }
  | { op: SqliteOp.SpeechCounts }
  // `chat` null: of all.
  | { op: SqliteOp.SpeechLanguages; chat: string | null }
  | { op: SqliteOp.MapPieceIds }
  | { op: SqliteOp.MapPiece; id: string }
  | { op: SqliteOp.Write; changes: Change[] }
  | { op: SqliteOp.Close }
  | { op: SqliteOp.ChatInfo };

export type SqliteAnswer = null | boolean | number | string | string[] | MessageRow | MessageRow[] | ChatInfoRow[]
  | SavedAttachment[] | BlobRow[] | Found[] | SpeechRow | UnwrittenRow[] | SpeechCount[] | Record<string, number>
  | Uint8Array<ArrayBuffer>;

export type SqliteMessage = { id: number; request: SqliteRequest };

// Why SQLite's own code didn't start.
export enum SqliteTrouble {
  // It couldn't be downloaded.
  NotDownloaded = 0,
  // The browser refuses to run it (WebAssembly).
  Refused = 1,
}

// `code`: SQLite's result code, when it gave one.
export type SqliteFailure = { error: string; code?: number; trouble?: SqliteTrouble };

export type SqliteReply = { id: number } & ({ answer: SqliteAnswer } | SqliteFailure);

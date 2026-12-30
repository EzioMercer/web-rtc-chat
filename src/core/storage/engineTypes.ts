import type { Shelf } from '../chat/Shelf.ts';
import type { SearchScope } from '../search/SearchScope.ts';
import type { Found } from '../search/types.ts';
import type { SpeechState } from '../speech/SpeechState.ts';
import type { SpeechRow } from '../speech/types.ts';

// What the app saves after unlock, behind one interface (see `data`), in SQLite. Callers never write SQL or touch
// storage: they read with the engine's fixed reads and write with Change lists, each list all or nothing.

// One saved value, as JSON text. Saved: never change a number, add new ones at the end.
export enum ValueName {
  // The contact list.
  Contacts = 0,
  // Our key for each contact (contact id -> its private half, encrypted with the data key).
  Keys = 1,
  // This device's settings.
  Settings = 2,
  // What our contacts see of us.
  Profile = 3,
  // The saved map's list of pieces.
  MapList = 5,
  // The latest world time known (see core/time): times stamped while it isn't known can't be before it.
  Clock = 6,
  // The backups whose files are still to come (see core/history/restores).
  Restores = 7,
  // What writes out speech: which of its files are here, and what there is (see core/speech/speechModels).
  SpeechModels = 8,
}

// A message of a chat: `pos` sorts it among the chat's others, `at` is its time, `shelves` the lists it is on (one bit
// each: 1 << Shelf), `data` the message as JSON. `speech`: only as read, what is said in its sound, if it is written
// out (see packSpeech): that is saved with its content.
export type MessageRow = {
  id: string;
  pos: number;
  at: number;
  shelves: number;
  data: string;
  speech?: string;
};

// A file message's saved content.
export type Attachment = {
  chat: string;
  message: string;
  blob: string;
};

// An attachment as read back, with whether its message is saved too: a file chosen and saved just before the tab
// closed may have no message row yet (its content is saved first, see saveFileBytes).
export type SavedAttachment = Attachment & { hasMessage: boolean };

// A chat's own record, beside its messages: what isn't any one message's (its waiting list and what is unread), as
// JSON. Written with the chat's messages.
export type ChatInfoRow = {
  chat: string;
  data: string;
};

// A saved file's content, kept once however many messages use it: `count` pieces of FILE_CHUNK bytes (the last one
// shorter), each encrypted on its own (see fileStore). `hash` is its fingerprint (see fileOps), which finds the same
// content when it comes again; it is only ever saved encrypted.
export type BlobRow = {
  id: string;
  size: number;
  count: number;
  hash: string;
};

// A voice or round video message whose sound isn't written out: `num` is its number (see sqliteWorker), for going on
// from it.
export type UnwrittenRow = { num: number; chat: string; id: string };

// How many voice and round video messages (`video`) have a text of this state and language; state null: nothing is
// known of theirs.
export type SpeechCount = { state: SpeechState | null; language: string; video: boolean; count: number };

// Saved as numbers only in memory, between the app and a worker: still written out, like every enum.
export enum ChangeType {
  SetValue = 0,
  PutMessages = 1,
  DeleteMessages = 2,
  // Every message and attachment of the chat, and its own record.
  DeleteChat = 3,
  Attach = 4,
  Detach = 5,
  PutBlob = 6,
  // The row, its small picture and what is said in it: its content goes after it (see Engine).
  DeleteBlob = 7,
  PutMapPiece = 8,
  DeleteMapPieces = 9,
  ClearMap = 10,
  // A chat's own record (see ChatInfoRow), written with the messages it names (null: it goes).
  SetChatInfo = 11,
  // A picture's or video's small picture (a JPEG), under its content's id.
  PutThumb = 12,
  // What is said in a content (see SpeechRow), in place of what was saved before.
  PutSpeech = 13,
  // Every content's.
  ClearSpeech = 14,
  // What is said in content `from` is said in `to` too, unless something is known of that already.
  CopySpeech = 15,
}

export type Change =
  | { type: ChangeType.SetValue; name: ValueName; value: string }
  | { type: ChangeType.PutMessages; chat: string; rows: MessageRow[] }
  | { type: ChangeType.DeleteMessages; chat: string; ids: string[] }
  | { type: ChangeType.DeleteChat; chat: string }
  | { type: ChangeType.Attach; attachment: Attachment }
  | { type: ChangeType.Detach; chat: string; message: string }
  | { type: ChangeType.PutBlob; blob: BlobRow }
  | { type: ChangeType.DeleteBlob; id: string }
  | { type: ChangeType.PutMapPiece; id: string; bytes: Uint8Array<ArrayBuffer> }
  | { type: ChangeType.DeleteMapPieces; ids: string[] }
  | { type: ChangeType.ClearMap }
  | { type: ChangeType.SetChatInfo; chat: string; data: string | null }
  | { type: ChangeType.PutThumb; blob: string; bytes: Uint8Array<ArrayBuffer> }
  | { type: ChangeType.PutSpeech; blob: string; speech: SpeechRow }
  | { type: ChangeType.ClearSpeech }
  | { type: ChangeType.CopySpeech; from: string; to: string };

// The storage engine (see sqliteEngine). Rows change only through `write`, a transaction. A file's content is saved
// apart (see fileStore), before its row, and deleted after it, so a closed tab leaves at most content that no row
// names, which is removed at the next unlock.
export type Engine = {
  value: (name: ValueName) => Promise<string | null>;
  // The chats that have messages, attachments or their own record.
  chats: () => Promise<string[]>;
  // A chat is read in pages, never whole: each read gives rows in the chat's order (by `pos`), at most `limit`.
  // The last `limit` messages.
  lastMessages: (chat: string, limit: number) => Promise<MessageRow[]>;
  // The `limit` messages right before place `pos`.
  messagesBefore: (chat: string, pos: number, limit: number) => Promise<MessageRow[]>;
  // The `limit` messages right after place `pos` (null: from the first one).
  messagesAfter: (chat: string, pos: number | null, limit: number) => Promise<MessageRow[]>;
  // The `limit` messages on list `shelf` right before place `pos` (null: its last ones), however far apart they are.
  shelfBefore: (chat: string, shelf: Shelf, pos: number | null, limit: number) => Promise<MessageRow[]>;
  // The `limit` messages on list `shelf` right after place `pos` (null: its first ones).
  shelfAfter: (chat: string, shelf: Shelf, pos: number | null, limit: number) => Promise<MessageRow[]>;
  // How many messages on list `shelf` stand between places `after` and `before` (null: up to its end), neither counted.
  shelfCount: (chat: string, shelf: Shelf, after: number, before: number | null) => Promise<number>;
  // The messages with these ids that are saved (in no particular order).
  messagesById: (chat: string, ids: string[]) => Promise<MessageRow[]>;
  // The earliest message written at or after time `at` (ms since 1970), if any.
  messageFrom: (chat: string, at: number) => Promise<MessageRow | null>;
  // How many messages a chat has.
  messageCount: (chat: string) => Promise<number>;
  // Every chat's own record.
  chatInfo: () => Promise<ChatInfoRow[]>;
  attachments: () => Promise<SavedAttachment[]>;
  blobs: () => Promise<BlobRow[]>;
  // The small picture of a content, if one was made.
  thumb: (blob: string) => Promise<Uint8Array<ArrayBuffer> | null>;
  // What is said in a content, or why that isn't known; null: nobody asked yet.
  speech: (blob: string) => Promise<SpeechRow | null>;
  // The last `limit` messages with a sound still to be written out, from the one numbered below `before` on (null: from
  // the newest): those nothing is known of, and those in one of these `languages`. `videos`: round video messages too.
  unwritten: (languages: string[], videos: boolean, before: number | null, limit: number) => Promise<UnwrittenRow[]>;
  // How far the writing out of all voice and round video messages is.
  speechCounts: () => Promise<SpeechCount[]>;
  // How many texts there are in each language, in one chat and in all of them.
  speechLanguages: (chat: string) => Promise<{ inChat: Record<string, number>; inAll: Record<string, number> }>;
  mapPieceIds: () => Promise<string[]>;
  mapPiece: (id: string) => Promise<Uint8Array<ArrayBuffer> | null>;
  // The best `limit` messages of all chats that have every word of `typed` (see askedPieces, nearestSaved). Other reads
  // and writes go on meanwhile; aborted, it stops and finds nothing.
  search: (typed: string, scope: SearchScope, limit: number, signal: AbortSignal) => Promise<Found[]>;
  // The ids of the last `limit` that have them in one chat, the last one first.
  searchChat: (chat: string, typed: string, scope: SearchScope, limit: number) => Promise<string[]>;
  write: (changes: Change[]) => Promise<void>;
  close: () => void;
};

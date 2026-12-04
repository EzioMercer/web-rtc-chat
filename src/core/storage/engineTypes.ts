// What the app saves after unlock, behind one interface (see `data`). Two engines keep it: SQLite in the browser's
// file storage, or IndexedDB where SQLite can't run. Callers never write SQL or touch storage: they read with the
// engine's fixed reads and write with Change lists, each list all or nothing.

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
  // What is unread in each chat.
  Unread = 4,
  // The saved map's list of pieces.
  MapList = 5,
}

// A message of a chat: `pos` sorts it among the chat's others, `at` is its time, `data` the message as JSON.
export type MessageRow = {
  id: string;
  pos: number;
  at: number;
  data: string;
};

// A file message's saved content.
export type Attachment = {
  chat: string;
  message: string;
  blob: string;
};

// A saved file's content: `count` pieces of FILE_CHUNK bytes (the last one shorter), each encrypted on its own.
export type BlobRow = {
  id: string;
  size: number;
  count: number;
};

// Saved as numbers only in memory, between the app and a worker: still written out, like every enum.
export enum ChangeType {
  SetValue = 0,
  PutMessages = 1,
  DeleteMessages = 2,
  // Every message and attachment of the chat.
  DeleteChat = 3,
  Attach = 4,
  Detach = 5,
  PutBlob = 6,
  // Only the row: its pieces go with deletePieces, after the row (see Engine).
  DeleteBlob = 7,
  PutMapPiece = 8,
  DeleteMapPieces = 9,
  ClearMap = 10,
  // Every value, message, attachment and content row (not the pieces or the map): a move starts from nothing.
  ClearRows = 11,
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
  | { type: ChangeType.ClearRows };

// One storage engine. Rows change only through `write`, a transaction. A file's pieces are its content, written
// before its row (putPieces) and deleted after it (deletePieces), so a closed tab leaves at most pieces that no row
// names, which are removed at the next unlock.
export type Engine = {
  value: (name: ValueName) => Promise<string | null>;
  // The chats that have messages or attachments.
  chats: () => Promise<string[]>;
  // A chat's messages, in order.
  messages: (chat: string) => Promise<MessageRow[]>;
  attachments: () => Promise<Attachment[]>;
  blobs: () => Promise<BlobRow[]>;
  // The blobs that have pieces saved.
  pieceOwners: () => Promise<string[]>;
  // How many pieces of a blob are saved (they are saved in order).
  pieceCount: (blob: string) => Promise<number>;
  // A piece as putPieces saved it, or null.
  piece: (blob: string, n: number) => Promise<Uint8Array<ArrayBuffer> | null>;
  mapPieceIds: () => Promise<string[]>;
  mapPiece: (id: string) => Promise<Uint8Array<ArrayBuffer> | null>;
  write: (changes: Change[]) => Promise<void>;
  // Pieces `first`, `first + 1`, … of a blob, already encrypted (see filePieceContext).
  putPieces: (blob: string, first: number, pieces: Uint8Array<ArrayBuffer>[]) => Promise<void>;
  deletePieces: (blobs: string[]) => Promise<void>;
  close: () => void;
};

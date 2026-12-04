// What the page and the saved chats' database worker say to each other (see chatDb and chatDbWorker).

// One saved message: `data` is the message as JSON, `pos` its place in the chat (rows are read in its order).
export type ChatRow = {
  id: string;
  pos: number;
  at: number;
  data: string;
};

export enum ChatDbOp {
  Open = 0,
  Load = 1,
  Write = 2,
  DeleteSlot = 3,
  KeepSlots = 4,
  Wipe = 5,
}

// `key`: the database key, 64 hex digits. Each chat's rows live under its slot (see historyKeys).
export type ChatDbRequest =
  | { op: ChatDbOp.Open; key: string }
  | { op: ChatDbOp.Load; slot: string }
  | { op: ChatDbOp.Write; slot: string; upserts: ChatRow[]; deletes: string[] }
  | { op: ChatDbOp.DeleteSlot; slot: string }
  | { op: ChatDbOp.KeepSlots; slots: string[] }
  | { op: ChatDbOp.Wipe };

// Open answers whether the file is kept on the device (false: in memory only, the browser gives no file storage),
// Load the chat's rows; the rest answer null.
export type ChatDbAnswer = { persistent: boolean } | ChatRow[] | null;

export type ChatDbMessage = { id: number; request: ChatDbRequest };

// `code`: SQLite's result code, when it gave one.
export type ChatDbReply = { id: number; answer: ChatDbAnswer } | { id: number; error: string; code?: number };

import { SQLITE_START_MS } from './config.ts';
import type { BlobRow, ChatInfoRow, Engine, MessageRow, SavedAttachment } from './engineTypes.ts';
import { type SqliteAnswer, SqliteOp, type SqliteReply, type SqliteRequest } from './sqliteTypes.ts';

type Waiting = { resolve: (answer: SqliteAnswer) => void; reject: (err: Error) => void };

let worker: Worker | null = null;
let next = 0;
const waiting = new Map<number, Waiting>();

// Every request still waiting fails, and the worker stops (it could not start, or the files are being deleted).
const stop = (err = new Error('Saved data: SQLite stopped')) => {
  waiting.forEach(({ reject }) => reject(err));
  waiting.clear();
  worker?.terminate();
  worker = null;
};

// The worker starts with the first request (temporary identities never load SQLite).
const start = (): Worker => {
  if (worker) {
    return worker;
  }

  const started = new Worker(new URL('./sqliteWorker.ts', import.meta.url), { type: 'module' });

  started.onmessage = ({ data }: MessageEvent<SqliteReply>) => {
    const entry = waiting.get(data.id);

    waiting.delete(data.id);

    if (!entry) {
      return;
    }

    if ('error' in data) {
      entry.reject(Object.assign(new Error(data.error), { code: data.code }));
    } else {
      entry.resolve(data.answer);
    }
  };
  started.onerror = (event) => {
    event.preventDefault();
    stop(new Error(`Saved data: SQLite could not start (${event.message || 'worker error'})`));
  };
  worker = started;

  return started;
};

const ask = <T extends SqliteAnswer>(request: SqliteRequest, transfer: Transferable[] = []): Promise<T> => (
  new Promise((resolve, reject) => {
    next += 1;
    waiting.set(next, { resolve: resolve as (answer: SqliteAnswer) => void, reject });
    start().postMessage({ id: next, request }, transfer);
  })
);

// The SQLite engine (see sqliteWorker), one request at a time. A failed request rejects with SQLite's result code
// in `code`, when it gave one.
export const sqliteEngine = {
  // Whether SQLite can run here at all: WebAssembly (off in Apple's Lockdown Mode), workers and file storage.
  possible: () => typeof WebAssembly === 'object' && typeof Worker === 'function'
    && typeof navigator.storage?.getDirectory === 'function',
  // Opens (or creates) the database with `key` (64 hex digits). No answer in time: the worker is stopped.
  open: async (key: string): Promise<Engine> => {
    const timer = setTimeout(() => stop(new Error('Saved data: SQLite did not start in time')), SQLITE_START_MS);

    try {
      await ask({ op: SqliteOp.Open, key });
    } finally {
      clearTimeout(timer);
    }

    return {
      value: name => ask<string | null>({ op: SqliteOp.Value, name }),
      chats: () => ask<string[]>({ op: SqliteOp.Chats }),
      lastMessages: (chat, limit) => ask<MessageRow[]>({ op: SqliteOp.LastMessages, chat, limit }),
      messagesBefore: (chat, pos, limit) => ask<MessageRow[]>({ op: SqliteOp.MessagesBefore, chat, pos, limit }),
      messagesAfter: (chat, pos, limit) => ask<MessageRow[]>({ op: SqliteOp.MessagesAfter, chat, pos, limit }),
      shelfBefore: (chat, shelf, pos, limit) => ask<MessageRow[]>({
        op: SqliteOp.ShelfBefore,
        chat,
        shelf,
        pos,
        limit,
      }),
      shelfAfter: (chat, shelf, pos, limit) => ask<MessageRow[]>({ op: SqliteOp.ShelfAfter, chat, shelf, pos, limit }),
      shelfCount: (chat, shelf, after, before) => ask<number>({ op: SqliteOp.ShelfCount, chat, shelf, after, before }),
      messagesById: (chat, ids) => ask<MessageRow[]>({ op: SqliteOp.MessagesById, chat, ids }),
      messageFrom: (chat, at) => ask<MessageRow | null>({ op: SqliteOp.MessageFrom, chat, at }),
      messageCount: chat => ask<number>({ op: SqliteOp.MessageCount, chat }),
      chatInfo: () => ask<ChatInfoRow[]>({ op: SqliteOp.ChatInfo }),
      attachments: () => ask<SavedAttachment[]>({ op: SqliteOp.Attachments }),
      blobs: () => ask<BlobRow[]>({ op: SqliteOp.Blobs }),
      thumb: blob => ask<Uint8Array<ArrayBuffer> | null>({ op: SqliteOp.Thumb, blob }),
      mapPieceIds: () => ask<string[]>({ op: SqliteOp.MapPieceIds }),
      mapPiece: id => ask<Uint8Array<ArrayBuffer> | null>({ op: SqliteOp.MapPiece, id }),
      write: async (changes) => {
        if (changes.length) {
          await ask({ op: SqliteOp.Write, changes });
        }
      },
      close: () => {
        if (worker) {
          void ask({ op: SqliteOp.Close }).catch(() => undefined);
        }
      },
    };
  },
  // Stops the worker, which lets go of the database's files.
  stop: () => stop(),
};

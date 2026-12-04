import { type ChatDbAnswer, ChatDbOp, type ChatDbReply, type ChatDbRequest, type ChatRow } from './chatDbTypes.ts';
import { CHAT_DB_START_MS } from './config.ts';

type Waiting = { resolve: (answer: ChatDbAnswer) => void; reject: (err: Error) => void };

let worker: Worker | null = null;
let next = 0;
const waiting = new Map<number, Waiting>();

// Every request still waiting fails (the worker could not start or stopped).
const failAll = (err: Error) => {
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

  const started = new Worker(new URL('./chatDbWorker.ts', import.meta.url), { type: 'module' });

  started.onmessage = ({ data }: MessageEvent<ChatDbReply>) => {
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
    failAll(new Error(`Saved chats: the database could not start (${event.message || 'worker error'})`));
  };
  worker = started;

  return started;
};

const ask = <T extends ChatDbAnswer>(request: ChatDbRequest): Promise<T> => new Promise((resolve, reject) => {
  next += 1;
  waiting.set(next, { resolve: resolve as (answer: ChatDbAnswer) => void, reject });
  start().postMessage({ id: next, request });
});

// The saved chats' database (see chatDbWorker), one request at a time. A failed request rejects with SQLite's
// result code in `code`, when it gave one.
export const chatDb = {
  // Opens (or creates) the database with `key` (64 hex digits). `persistent` false: kept in memory only. No answer in
  // time: the worker is stopped (the next request starts a new one).
  open: (key: string) => {
    const late = () => failAll(new Error('Saved chats: the database did not start in time'));

    const timer = setTimeout(late, CHAT_DB_START_MS);

    return ask<{ persistent: boolean }>({ op: ChatDbOp.Open, key }).finally(() => clearTimeout(timer));
  },
  // A chat's rows, in order.
  load: (slot: string) => ask<ChatRow[]>({ op: ChatDbOp.Load, slot }),
  // Deletes and writes rows of a chat in one transaction.
  write: (slot: string, upserts: ChatRow[], deletes: string[]) => ask<null>({
    op: ChatDbOp.Write,
    slot,
    upserts,
    deletes,
  }),
  deleteSlot: (slot: string) => ask<null>({ op: ChatDbOp.DeleteSlot, slot }),
  // Deletes the rows of every other slot (left over from a chat deleted or replaced when the tab closed).
  keepSlots: (slots: string[]) => ask<null>({ op: ChatDbOp.KeepSlots, slots }),
  // Closes the database and deletes its files.
  wipe: () => ask<null>({ op: ChatDbOp.Wipe }),
};

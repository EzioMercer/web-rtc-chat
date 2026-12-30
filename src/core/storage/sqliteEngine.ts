import { MissingFile } from '../failure/MissingFile.ts';
import { AppError } from '../i18n/AppError.ts';
import type { Found } from '../search/types.ts';
import { SQLITE_START_MS } from './config.ts';
import type { SpeechRow } from '../speech/types.ts';
import type {
  BlobRow,
  ChatInfoRow,
  Engine,
  MessageRow,
  SavedAttachment,
  SpeechCount,
  UnwrittenRow,
} from './engineTypes.ts';
import {
  type SqliteAnswer,
  type SqliteFailure,
  SqliteOp,
  type SqliteReply,
  type SqliteRequest,
  SqliteTrouble,
} from './sqliteTypes.ts';
import type { StorePlace } from './StorePlace.ts';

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

const failed = ({ error, code, trouble }: SqliteFailure): Error => {
  const err = Object.assign(new Error(error), { code });

  if (trouble === undefined) {
    return err;
  }

  return trouble === SqliteTrouble.Refused ? new AppError('errors.noWasm') : new MissingFile(err);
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

    if ('error' in data) {
      entry?.reject(failed(data));
    } else {
      entry?.resolve(data.answer);
    }
  };
  started.onerror = (event) => {
    event.preventDefault();
    stop(new MissingFile(new Error(`SQLite's worker could not start (${event.message || 'worker error'})`)));
  };
  worker = started;

  return started;
};

// `signal`: of a search, which stops when nobody waits for it any more.
const ask = <T extends SqliteAnswer>(request: SqliteRequest, signal?: AbortSignal): Promise<T> => (
  new Promise((resolve, reject) => {
    next += 1;

    const id = next;

    waiting.set(id, { resolve: resolve as (answer: SqliteAnswer) => void, reject });
    start().postMessage({ id, request });
    signal?.addEventListener('abort', () => worker?.postMessage({ id, request: { op: SqliteOp.StopSearch } }));
  })
);

// The SQLite engine (see sqliteWorker), one request at a time; only a search lets others in between its pieces. A
// failed request rejects with SQLite's result code in `code`, when it gave one.
export const sqliteEngine = {
  // Opens the database in `place` with `key` (64 hex digits); `fresh` makes a new one. When SQLite itself can't start,
  // or gives no answer in time, it rejects with MissingFile (not downloaded) or errors.noWasm (the browser refuses
  // it), and the next try starts from the beginning.
  open: async (key: string, place: StorePlace, fresh: boolean): Promise<Engine> => {
    const timer = setTimeout(
      () => stop(new MissingFile(new Error('SQLite did not start in time'))),
      SQLITE_START_MS,
    );

    try {
      await ask({ op: SqliteOp.Open, key, place, fresh });
    } catch (err) {
      stop();
      throw err;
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
      speech: blob => ask<SpeechRow | null>({ op: SqliteOp.Speech, blob }),
      unwritten: (languages, videos, before, limit) => ask<UnwrittenRow[]>({
        op: SqliteOp.Unwritten,
        languages,
        videos,
        before,
        limit,
      }),
      speechCounts: () => ask<SpeechCount[]>({ op: SqliteOp.SpeechCounts }),
      speechLanguages: async chat => ({
        inChat: await ask<Record<string, number>>({ op: SqliteOp.SpeechLanguages, chat }),
        inAll: await ask<Record<string, number>>({ op: SqliteOp.SpeechLanguages, chat: null }),
      }),
      mapPieceIds: () => ask<string[]>({ op: SqliteOp.MapPieceIds }),
      mapPiece: id => ask<Uint8Array<ArrayBuffer> | null>({ op: SqliteOp.MapPiece, id }),
      search: (typed, scope, limit, signal) => ask<Found[]>({ op: SqliteOp.Search, typed, scope, limit }, signal),
      searchChat: (chat, typed, scope, limit) => ask<string[]>({ op: SqliteOp.SearchChat, chat, typed, scope, limit }),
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

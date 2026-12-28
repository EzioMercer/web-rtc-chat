import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IDB_DATA_NAME, SQLITE_CIPHER_SETUP, SQLITE_FILE } from '../../src/core/storage/config.ts';
import { type Change, ChangeType, type MessageRow } from '../../src/core/storage/engineTypes.ts';
import { installIdbVfs } from '../../src/core/storage/installIdbVfs.ts';
import type { IdbFile } from '../../src/core/storage/openIdbFile.ts';
import { type SqliteAnswer, SqliteOp, type SqliteRequest } from '../../src/core/storage/sqliteTypes.ts';
import { StorePlace } from '../../src/core/storage/StorePlace.ts';
import sqlite3InitModule, { type Sqlite3 } from '../../src/vendor/sqlite3mc/sqlite3.mjs';
import { createClock } from './harness/createClock.ts';
import { createDatabases } from './harness/createDatabases.ts';
import { createWorkers } from './harness/createWorkers.ts';

const KEY = '5'.repeat(64);
const SQLITE = path.resolve(import.meta.dirname, '../../src/vendor/sqlite3mc/sqlite3.wasm');

const row = (id: string, pos: number, text: string): MessageRow => ({
  id,
  pos,
  at: 1_700_000_000_000 + pos,
  shelves: 0,
  data: JSON.stringify({ kind: 0, id, from: 'me', at: 1, text }),
});

// The app's own SQLite worker with a file of its own, and that file as someone who has the key could read it.
const createStore = async () => {
  const clock = createClock();
  const databases = await createDatabases(clock);
  const storage = databases.storage();
  const { forPage } = await createWorkers(clock, databases);
  const { Worker } = forPage({
    globals: { crypto, console, Date, IDBKeyRange: databases.IDBKeyRange },
    storage,
    isFull: () => false,
  });
  const worker = new Worker(new URL('file:///sqliteWorker.ts'));
  let next = 1;

  const ask = async (request: SqliteRequest) => {
    let answer: { answer?: SqliteAnswer; error?: string } | null = null;

    worker.onmessage = ({ data }) => {
      answer = data as { answer?: SqliteAnswer; error?: string };
    };
    worker.postMessage({ id: next, request });
    next += 1;
    expect(await clock.until(() => answer !== null, 60_000)).toBe(true);

    return answer as unknown as { answer?: SqliteAnswer; error?: string };
  };

  const write = (...changes: Change[]) => ask({ op: SqliteOp.Write, changes });

  const blocks = async () => {
    const all: Uint8Array[] = [];

    storage.open(IDB_DATA_NAME).onsuccess = ({ target }) => {
      const store = (target as unknown as { result: IDBDatabase }).result.transaction('blocks').objectStore('blocks');

      store.openCursor().onsuccess = (event) => {
        const cursor = (event.target as unknown as { result: IDBCursorWithValue | null }).result;

        if (cursor) {
          all[Number(cursor.key)] = cursor.value as Uint8Array;
          cursor.continue();
        }
      };
    };
    await clock.pass(1_000);

    return all;
  };

  return { ask, write, blocks };
};

let sqlite3: Sqlite3;
let vfs: string;
let whole = Buffer.alloc(0);

// Everything in the file, every page of it, used or not, without its encryption.
const pagesOf = (blocks: Uint8Array[]) => {
  whole = Buffer.concat(blocks);

  const db = new sqlite3.oo1.DB({ filename: SQLITE_FILE, flags: 'w', vfs });

  try {
    SQLITE_CIPHER_SETUP.forEach(sql => db.exec(sql));
    db.exec(`PRAGMA hexkey = '${KEY}'`);

    return Buffer.concat(db.exec({
      sql: 'SELECT data FROM sqlite_dbpage',
      rowMode: 'array',
      returnValue: 'resultRows',
    }).map(([page]) => page as Uint8Array)).toString('latin1');
  } finally {
    db.close();
  }
};

describe('what is deleted', () => {
  beforeAll(async () => {
    const compiled = new WebAssembly.Module(readFileSync(SQLITE));

    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    sqlite3 = await (sqlite3InitModule as unknown as (options: object) => Promise<Sqlite3>)({
      instantiateWasm: (imports: WebAssembly.Imports, ready: (instance: WebAssembly.Instance) => void) => {
        ready(new WebAssembly.Instance(compiled, imports));

        return {};
      },
    });

    // As sqliteWorker puts the encryption over it.
    const below = installIdbVfs(sqlite3, {
      size: () => whole.length,
      read: (into: Uint8Array, at: number) => {
        into.fill(0);
        into.set(whole.subarray(at, at + into.length));

        return Math.max(0, Math.min(into.length, whole.length - at));
      },
    } as unknown as IdbFile);

    expect(sqlite3.capi.sqlite3mc_vfs_create(below, 0)).toBe(0);
    vfs = `multipleciphers-${below}`;
  });

  afterEach(() => vi.restoreAllMocks());

  it('is gone from the file, with its words, and so are the words an edit took out', async () => {
    const { ask, write, blocks } = await createStore();
    const texts = ['bananas here', 'lemons here', 'cherries here'];

    expect(await ask({ op: SqliteOp.Open, key: KEY, place: StorePlace.IndexedDb, fresh: true }))
      .not.toHaveProperty('error');
    await write({
      type: ChangeType.PutMessages,
      chat: 'anna',
      rows: Array.from({ length: 300 }, (_, i) => row(`m${i}`, i, texts[i - 100] ?? `filler${i} here`)),
    });

    const before = pagesOf(await blocks());

    expect(['bananas', 'lemons', 'cherries'].filter(word => before.includes(word))).toHaveLength(3);

    await write({ type: ChangeType.DeleteMessages, chat: 'anna', ids: ['m100'] });
    await write({ type: ChangeType.PutMessages, chat: 'anna', rows: [row('m101', 101, 'oranges here')] });

    const after = pagesOf(await blocks());

    expect(['bananas', 'lemons'].filter(word => after.includes(word))).toEqual([]);
    expect(['cherries', 'oranges'].filter(word => after.includes(word))).toHaveLength(2);
    expect((await ask({ op: SqliteOp.Search, typed: 'here', limit: 500 })).answer).toHaveLength(299);
  });

  it('is gone with a whole chat, and one deleted after it', async () => {
    const { ask, write, blocks } = await createStore();

    await ask({ op: SqliteOp.Open, key: KEY, place: StorePlace.IndexedDb, fresh: true });
    await write(...['anna', 'boris'].map((chat): Change => ({
      type: ChangeType.PutMessages,
      chat,
      rows: Array.from({ length: 500 }, (_, i) => row(`m${i}`, i, `${chat}says${i} hello`)),
    })));
    await write({ type: ChangeType.DeleteChat, chat: 'anna' });
    expect(pagesOf(await blocks()).match(/annasays\d*/g)).toBeNull();

    await write({ type: ChangeType.DeleteMessages, chat: 'boris', ids: ['m77'] });

    const left = pagesOf(await blocks());

    expect(left).toContain('borissays78');
    expect(left).not.toContain('borissays77');
    expect((await ask({ op: SqliteOp.Search, typed: 'hello', limit: 1000 })).answer).toHaveLength(499);
  });
});

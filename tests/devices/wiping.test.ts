import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IDB_DATA_NAME, SQLITE_CIPHER_SETUP, SQLITE_FILE } from '../../src/core/storage/config.ts';
import { type Change, ChangeType } from '../../src/core/storage/engineTypes.ts';
import { installIdbVfs } from '../../src/core/storage/installIdbVfs.ts';
import type { IdbFile } from '../../src/core/storage/openIdbFile.ts';
import sqlite3InitModule, { type Sqlite3 } from '../../src/vendor/sqlite3mc/sqlite3.mjs';
import { createStore } from './harness/createStore.ts';
import { textRow } from './harness/textRow.ts';

const KEY = '5'.repeat(64);
const SQLITE = path.resolve(import.meta.dirname, '../../src/vendor/sqlite3mc/sqlite3.wasm');

// The file of a store, piece by piece, as someone who has the key could read it.
const blocksOf = async ({ storage, clock }: Awaited<ReturnType<typeof createStore>>) => {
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
    const store = await createStore(KEY);
    const { write, search } = store;
    const texts = ['bananas here', 'lemons here', 'cherries here'];

    await write({
      type: ChangeType.PutMessages,
      chat: 'anna',
      rows: Array.from({ length: 300 }, (_, i) => textRow(`m${i}`, i, texts[i - 100] ?? `filler${i} here`)),
    });

    const before = pagesOf(await blocksOf(store));

    expect(['bananas', 'lemons', 'cherries'].filter(word => before.includes(word))).toHaveLength(3);

    await write({ type: ChangeType.DeleteMessages, chat: 'anna', ids: ['m100'] });
    await write({ type: ChangeType.PutMessages, chat: 'anna', rows: [textRow('m101', 101, 'oranges here')] });

    const after = pagesOf(await blocksOf(store));

    expect(['bananas', 'lemons'].filter(word => after.includes(word))).toEqual([]);
    expect(['cherries', 'oranges'].filter(word => after.includes(word))).toHaveLength(2);
    expect(await search('here', 500)).toHaveLength(299);
  });

  it('is gone with a whole chat, and one deleted after it', async () => {
    const store = await createStore(KEY);
    const { write, search } = store;

    await write(...['anna', 'boris'].map((chat): Change => ({
      type: ChangeType.PutMessages,
      chat,
      rows: Array.from({ length: 500 }, (_, i) => textRow(`m${i}`, i, `${chat}says${i} hello`)),
    })));
    await write({ type: ChangeType.DeleteChat, chat: 'anna' });
    expect(pagesOf(await blocksOf(store)).match(/annasays\d*/g)).toBeNull();

    await write({ type: ChangeType.DeleteMessages, chat: 'boris', ids: ['m77'] });

    const left = pagesOf(await blocksOf(store));

    expect(left).toContain('borissays78');
    expect(left).not.toContain('borissays77');
    expect(await search('hello', 1000)).toHaveLength(499);
  });
});

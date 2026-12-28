import type { Shelf } from '../chat/Shelf.ts';
import { bytesToHex } from '../crypto/bytesToHex.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { seal } from '../crypto/seal.ts';
import type { Sealed } from '../crypto/types.ts';
import { unseal } from '../crypto/unseal.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { IDB_DATA_NAME, IDB_FILES_NAME, SQLITE_NOTADB } from './config.ts';
import { deleteIdb } from './deleteIdb.ts';
import type { Change, Engine, ValueName } from './engineTypes.ts';
import { fileStore } from './fileStore.ts';
import { createIdbEngine } from './idbEngine.ts';
import { idbExists } from './idbExists.ts';
import { kv } from './kv.ts';
import { moveData } from './moveData.ts';
import { moveFiles } from './moveFiles.ts';
import { sqliteEngine } from './sqliteEngine.ts';
import { StoreKind } from './StoreKind.ts';
import { wipeFiles } from './wipeFiles.ts';
import { wipeIdb } from './wipeIdb.ts';

// `moving`: files are still being copied from IndexedDB to SQLite's file storage (see moveFiles).
type Opened = { engine: Engine; kind: StoreKind; moving: boolean };

type State = {
  // The data key it was opened with, and the opening (every use waits for it).
  key: CryptoKey | null;
  opening: Promise<Opened> | null;
  engine: Engine | null;
  kind: StoreKind | null;
  moving: boolean;
};

const state: State = { key: null, opening: null, engine: null, kind: null, moving: false };
// Counts openings and closings: an opening that finishes after another began (or a close) lets its engine go.
let generation = 0;
let queue: Promise<unknown> = Promise.resolve();

const engine = (): Engine => {
  if (!state.engine) {
    throw new Error('The saved data is not open');
  }

  return state.engine;
};

// Writes run one after another, in the order they were asked for (each first encrypts what it writes, which takes
// a different time for each).
const enqueue = <T>(job: (engine: Engine) => Promise<T>): Promise<T> => {
  const next = queue.then(() => job(engine()));

  queue = next.catch(() => undefined);

  return next;
};

// Deletes both engines' data, the SQLite files and its key.
const wipeAll = async () => {
  sqliteEngine.stop();
  fileStore.close();
  await wipeIdb();
  await wipeFiles();
  await kv.delete(STORAGE_KEYS.dbKey);
  await kv.delete(STORAGE_KEYS.store);
};

// The SQLite database's key: random, saved encrypted with the data key (so changing the protection doesn't touch it).
const sqliteKey = async (dataKey: CryptoKey, fresh: boolean): Promise<string> => {
  const saved = fresh ? undefined : await kv.get<Sealed>(STORAGE_KEYS.dbKey);
  const raw = saved ? await unseal(dataKey, saved) : randomBytes(32);

  if (!saved) {
    await kv.set(STORAGE_KEYS.dbKey, await seal(dataKey, raw));
  }

  const hex = bytesToHex(raw);

  raw.fill(0);

  return hex;
};

// The engine that holds this identity's data. A new one: SQLite if it starts in time, else IndexedDB (no
// WebAssembly, as in Apple's Lockdown Mode, SQLite not downloaded, or no file storage, as in private windows).
const openEngine = async (dataKey: CryptoKey, fresh: boolean): Promise<Opened> => {
  if (fresh) {
    await wipeAll();
  }

  const kind = fresh ? null : await kv.get<StoreKind>(STORAGE_KEYS.store) ?? StoreKind.IndexedDb;

  if (kind === StoreKind.Sqlite) {
    const engine = await sqliteEngine.open(await sqliteKey(dataKey, false));

    // Left over when the tab closed right after a move (see move); files still to copy stay until they are.
    await deleteIdb(IDB_DATA_NAME).catch(() => undefined);

    return { engine, kind, moving: await idbExists(IDB_FILES_NAME).catch(() => false) };
  }

  if (kind === null && sqliteEngine.possible()) {
    try {
      const engine = await sqliteEngine.open(await sqliteKey(dataKey, true));

      await kv.set(STORAGE_KEYS.store, StoreKind.Sqlite);

      return { engine, kind: StoreKind.Sqlite, moving: false };
    } catch (err) {
      console.warn('SQLite could not start: the data is saved in IndexedDB', err);
      sqliteEngine.stop();
      await kv.delete(STORAGE_KEYS.dbKey);
    }
  }

  if (kind === null) {
    await kv.set(STORAGE_KEYS.store, StoreKind.IndexedDb);
  }

  return { engine: await createIdbEngine(dataKey), kind: StoreKind.IndexedDb, moving: false };
};

// SQLite for a move, with the key of an earlier try (whose copy goes on), or a new one. A file left by a try whose
// key is gone is deleted first.
const moveTarget = async (dataKey: CryptoKey): Promise<Engine> => {
  try {
    return await sqliteEngine.open(await sqliteKey(dataKey, false));
  } catch (err) {
    if ((err as { code?: number }).code !== SQLITE_NOTADB) {
      throw err;
    }

    sqliteEngine.stop();
    await wipeFiles();

    return sqliteEngine.open(await sqliteKey(dataKey, true));
  }
};

const close = () => {
  generation += 1;
  state.engine?.close();
  fileStore.close();
  state.engine = null;
  state.kind = null;
  state.moving = false;
  state.opening = null;
  state.key = null;
};

// Everything saved after unlock (see engineTypes), in SQLite or IndexedDB (see openEngine): opened once per data
// key, read with fixed reads, written with lists of changes, each all or nothing. A temporary identity never opens
// it.
export const data = {
  // Opens the saved data with the data key. `fresh`: what was saved before (another identity's) is deleted first.
  open: (key: CryptoKey, fresh = false): Promise<void> => {
    if (state.key === key && state.opening && !fresh) {
      return state.opening.then(() => undefined);
    }

    close();

    const mine = generation;

    const run = async (): Promise<Opened> => {
      await queue;

      const opened = await openEngine(key, fresh);

      // Closed meanwhile, or opened again.
      if (generation !== mine) {
        opened.engine.close();
        throw new Error('The saved data was closed');
      }

      state.engine = opened.engine;
      state.kind = opened.kind;
      state.moving = opened.moving;
      await fileStore.open(key, opened.kind, opened.moving);

      return opened;
    };

    const opening = run();

    state.key = key;
    state.opening = opening;
    opening.catch(() => {
      if (state.opening === opening) {
        close();
      }
    });

    return opening.then(() => undefined);
  },
  isOpen: () => state.engine !== null,
  // Whether the data is in IndexedDB while SQLite might run here now (see move).
  movable: () => state.kind === StoreKind.IndexedDb && sqliteEngine.possible(),
  // Moves the data from IndexedDB to SQLite, if SQLite starts: copies the rows and the map (see moveData), then
  // switches over and deletes the old rows; the files follow in the background (see moveFiles). Stopped or failed,
  // the data stays in IndexedDB and the copy so far in SQLite, for the next try. Resolves with whether it moved.
  // Nothing else is written meanwhile.
  move: (onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<boolean> => enqueue(
    async (from) => {
      const key = state.key;

      if (state.kind !== StoreKind.IndexedDb || !key || !sqliteEngine.possible()) {
        return false;
      }

      let to: Engine;

      try {
        to = await moveTarget(key);
      } catch (err) {
        console.warn('SQLite could not start: the data stays in IndexedDB', err);
        sqliteEngine.stop();

        return false;
      }

      try {
        await moveData(from, to, onProgress, signal);
        await kv.set(STORAGE_KEYS.store, StoreKind.Sqlite);
      } catch (err) {
        sqliteEngine.stop();
        throw err;
      }

      from.close();
      state.engine = to;
      state.kind = StoreKind.Sqlite;
      state.moving = true;
      await fileStore.open(key, StoreKind.Sqlite, true);
      await deleteIdb(IDB_DATA_NAME).catch((err: unknown) => console.warn('The old rows are deleted next time', err));

      return true;
    },
  ),
  // Whether files are still to be copied from IndexedDB (see moveFiles).
  filesMoving: () => state.moving,
  // Moves them in the background (see moveFiles), then deletes what is left of IndexedDB's files. Resolves when
  // done; stops (rejects) when the data is closed, to go on at the next unlock.
  moveFiles: async (onProgress: (done: number, total: number) => void): Promise<void> => {
    const { key } = state;
    const mine = generation;

    if (!state.moving || !key) {
      return;
    }

    await moveFiles(await engine().blobs(), onProgress, () => generation !== mine);

    if (generation !== mine) {
      throw new Error('The saved data was closed');
    }

    state.moving = false;
    await fileStore.open(key, StoreKind.Sqlite, false);
    await deleteIdb(IDB_FILES_NAME).catch((err: unknown) => console.warn('The old files are deleted next time', err));
  },
  value: (name: ValueName) => engine().value(name),
  chats: () => engine().chats(),
  lastMessages: (chat: string, limit: number) => engine().lastMessages(chat, limit),
  messagesBefore: (chat: string, pos: number, limit: number) => engine().messagesBefore(chat, pos, limit),
  messagesAfter: (chat: string, pos: number | null, limit: number) => engine().messagesAfter(chat, pos, limit),
  shelfBefore: (chat: string, shelf: Shelf, pos: number | null, limit: number) => (
    engine().shelfBefore(chat, shelf, pos, limit)
  ),
  shelfAfter: (chat: string, shelf: Shelf, pos: number | null, limit: number) => (
    engine().shelfAfter(chat, shelf, pos, limit)
  ),
  shelfCount: (chat: string, shelf: Shelf, after: number, before: number | null) => (
    engine().shelfCount(chat, shelf, after, before)
  ),
  messagesById: (chat: string, ids: string[]) => engine().messagesById(chat, ids),
  messageFrom: (chat: string, at: number) => engine().messageFrom(chat, at),
  messageCount: (chat: string) => engine().messageCount(chat),
  chatInfo: () => engine().chatInfo(),
  attachments: () => engine().attachments(),
  blobs: () => engine().blobs(),
  thumb: (blob: string) => engine().thumb(blob),
  mapPieceIds: () => engine().mapPieceIds(),
  mapPiece: (id: string) => engine().mapPiece(id),
  write: (changes: Change[]) => enqueue(opened => opened.write(changes)),
  // Lets go of it (a failed restore's new identity, or going temporary).
  close,
  // Deletes everything saved after unlock. If that fails what is left stays encrypted with a key that is gone with
  // the rest; the next identity deletes it first (see open).
  wipe: async () => {
    close();
    await queue;
    await wipeAll();
  },
};

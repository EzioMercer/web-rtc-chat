import { bytesToHex } from '../crypto/bytesToHex.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { seal } from '../crypto/seal.ts';
import type { Sealed } from '../crypto/types.ts';
import { unseal } from '../crypto/unseal.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import type { Change, Engine, ValueName } from './engineTypes.ts';
import { createIdbEngine } from './idbEngine.ts';
import { kv } from './kv.ts';
import { sqliteEngine } from './sqliteEngine.ts';
import { StoreKind } from './StoreKind.ts';
import { wipeFiles } from './wipeFiles.ts';
import { wipeIdb } from './wipeIdb.ts';

type State = {
  // The data key it was opened with, and the opening (every use waits for it).
  key: CryptoKey | null;
  opening: Promise<Engine> | null;
  engine: Engine | null;
};

const state: State = { key: null, opening: null, engine: null };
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
const openEngine = async (dataKey: CryptoKey, fresh: boolean): Promise<Engine> => {
  if (fresh) {
    await wipeAll();
  }

  const kind = fresh ? null : await kv.get<StoreKind>(STORAGE_KEYS.store) ?? StoreKind.IndexedDb;

  if (kind === StoreKind.Sqlite) {
    return sqliteEngine.open(await sqliteKey(dataKey, false));
  }

  if (kind === null && sqliteEngine.possible()) {
    try {
      const engine = await sqliteEngine.open(await sqliteKey(dataKey, true));

      await kv.set(STORAGE_KEYS.store, StoreKind.Sqlite);

      return engine;
    } catch (err) {
      console.warn('SQLite could not start: the data is saved in IndexedDB', err);
      sqliteEngine.stop();
      await kv.delete(STORAGE_KEYS.dbKey);
    }
  }

  if (kind === null) {
    await kv.set(STORAGE_KEYS.store, StoreKind.IndexedDb);
  }

  return createIdbEngine(dataKey);
};

const close = () => {
  generation += 1;
  state.engine?.close();
  state.engine = null;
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

    const run = async (): Promise<Engine> => {
      await queue;

      const opened = await openEngine(key, fresh);

      // Closed meanwhile, or opened again.
      if (generation !== mine) {
        opened.close();
        throw new Error('The saved data was closed');
      }

      state.engine = opened;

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
  value: (name: ValueName) => engine().value(name),
  chats: () => engine().chats(),
  messages: (chat: string) => engine().messages(chat),
  attachments: () => engine().attachments(),
  blobs: () => engine().blobs(),
  pieceOwners: () => engine().pieceOwners(),
  piece: (blob: string, n: number) => engine().piece(blob, n),
  mapPieceIds: () => engine().mapPieceIds(),
  mapPiece: (id: string) => engine().mapPiece(id),
  write: (changes: Change[]) => enqueue(opened => opened.write(changes)),
  putPieces: (blob: string, first: number, pieces: Uint8Array<ArrayBuffer>[]) => enqueue(
    opened => opened.putPieces(blob, first, pieces),
  ),
  deletePieces: (blobs: string[]) => enqueue(opened => opened.deletePieces(blobs)),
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

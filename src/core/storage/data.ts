import type { Shelf } from '../chat/Shelf.ts';
import type { SearchScope } from '../search/SearchScope.ts';
import { bytesToHex } from '../crypto/bytesToHex.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { seal } from '../crypto/seal.ts';
import type { Sealed } from '../crypto/types.ts';
import { unseal } from '../crypto/unseal.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import type { Change, Engine, ValueName } from './engineTypes.ts';
import { fileStore } from './fileStore.ts';
import { findPlace } from './findPlace.ts';
import { kv } from './kv.ts';
import { sqliteEngine } from './sqliteEngine.ts';
import type { StorePlace } from './StorePlace.ts';
import { wipeFiles } from './wipeFiles.ts';
import { wipeIdb } from './wipeIdb.ts';

type State = {
  // The data key it was opened with, and the opening (every use waits for it).
  key: CryptoKey | null;
  opening: Promise<void> | null;
  engine: Engine | null;
};

type Opened = { engine: Engine; place: StorePlace };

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

const toHex = (raw: Uint8Array<ArrayBuffer>): string => {
  const hex = bytesToHex(raw);

  raw.fill(0);

  return hex;
};

// Deletes the database and the files, wherever they lie, and the database's key.
const wipeAll = async () => {
  sqliteEngine.stop();
  fileStore.close();
  await wipeIdb();
  await wipeFiles();
  await kv.delete(STORAGE_KEYS.dbKey);
  await kv.delete(STORAGE_KEYS.store);
};

// The database's key: random, saved encrypted with the data key (so changing the protection doesn't touch it).
const makeKey = async (dataKey: CryptoKey): Promise<string> => {
  const raw = randomBytes(32);

  await kv.set(STORAGE_KEYS.dbKey, await seal(dataKey, raw));

  return toHex(raw);
};

const savedKey = async (dataKey: CryptoKey): Promise<string> => {
  const sealed = await kv.get<Sealed>(STORAGE_KEYS.dbKey);

  if (!sealed) {
    throw new Error('Saved data: its key is gone');
  }

  return toHex(await unseal(dataKey, sealed));
};

// A new, empty database, once what was saved before is deleted. Where it lies is saved last, for the next start.
const makeEngine = async (dataKey: CryptoKey): Promise<Opened> => {
  await wipeAll();

  const place = await findPlace();
  const engine = await sqliteEngine.open(await makeKey(dataKey), place, true);

  await kv.set(STORAGE_KEYS.store, place);

  return { engine, place };
};

const openEngine = async (dataKey: CryptoKey): Promise<Opened> => {
  const place = await kv.get<StorePlace>(STORAGE_KEYS.store);

  if (place === undefined) {
    throw new Error('Saved data: nothing says where it is');
  }

  return { engine: await sqliteEngine.open(await savedKey(dataKey), place, false), place };
};

const close = () => {
  generation += 1;
  state.engine?.close();
  fileStore.close();
  state.engine = null;
  state.opening = null;
  state.key = null;
};

// Everything saved after unlock (see engineTypes), in SQLite: opened once per data key, read with fixed reads, written
// with lists of changes, each all or nothing. A temporary identity never opens it.
export const data = {
  // Opens the saved data with the data key. `fresh`: what was saved before (another identity's) is deleted first.
  open: (key: CryptoKey, fresh = false): Promise<void> => {
    if (state.key === key && state.opening && !fresh) {
      return state.opening;
    }

    close();

    const mine = generation;

    const run = async () => {
      const { engine: opened, place } = await (fresh ? makeEngine(key) : openEngine(key));

      // Closed meanwhile, or opened again.
      if (generation !== mine) {
        opened.close();
        throw new Error('The saved data was closed');
      }

      state.engine = opened;
      await fileStore.open(key, place);
    };

    // After every write and opening before it: they use the same worker.
    const opening = queue.then(run);

    queue = opening.catch(() => undefined);
    state.key = key;
    state.opening = opening;
    opening.catch(() => {
      if (state.opening === opening) {
        close();
      }
    });

    return opening;
  },
  isOpen: () => state.engine !== null,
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
  speech: (blob: string) => engine().speech(blob),
  unwritten: (languages: string[], videos: boolean, before: number | null, limit: number) => (
    engine().unwritten(languages, videos, before, limit)
  ),
  speechCounts: () => engine().speechCounts(),
  speechLanguages: (chat: string | null) => engine().speechLanguages(chat),
  mapPieceIds: () => engine().mapPieceIds(),
  mapPiece: (id: string) => engine().mapPiece(id),
  search: (typed: string, scope: SearchScope, limit: number, signal: AbortSignal) => (
    engine().search(typed, scope, limit, signal)
  ),
  searchChat: (chat: string, typed: string, scope: SearchScope, limit: number) => (
    engine().searchChat(chat, typed, scope, limit)
  ),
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

import { deflateBlob } from '../compression/deflateBlob.ts';
import { inflateBlob } from '../compression/inflateBlob.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { sealJson } from '../crypto/sealJson.ts';
import type { Sealed } from '../crypto/types.ts';
import { unsealJson } from '../crypto/unsealJson.ts';
import { openRecord } from '../history/openRecord.ts';
import { sealRecord } from '../history/sealRecord.ts';
import { ProtectionMode } from '../identity/types.ts';
import { vault } from '../identity/vault.ts';
import { kv, type KvWrite } from '../storage/kv.ts';
import { MAX_PIECE_BYTES, SAVE_LIST_DELAY_MS, UNUSED_MS } from './config.ts';
import { mapKeys } from './mapKeys.ts';

// One saved piece: a map piece ("14/8800/5400") or one of the map's files (a font's letters, the icons).
export type SavedPiece = {
  // Where its bytes are saved (mapKeys.piece).
  id: string;
  // The map build it came from ('' for files, which don't change with the map).
  build: string;
  // When a screen last showed it (ms since 1970).
  seen: number;
  // Its size as saved, zipped.
  size: number;
  // Never removed by itself: the world's first levels and the files.
  keep?: boolean;
};

type MapList = {
  pieces: Record<string, SavedPiece>;
  // The newest map build we know of, for when OpenFreeMap can't be asked.
  build?: string;
};

type State = {
  key: CryptoKey;
  mode: ProtectionMode | null;
  list: MapList;
  // A temporary identity saves nothing: its pieces stay in memory until the tab closes.
  memory: Map<string, Uint8Array<ArrayBuffer>> | null;
};

let loading: Promise<State> | null = null;
let current: State | null = null;
let saveTimer = 0;

const toBytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

// The list of saved pieces, for this identity. Saved pieces the list doesn't know (the tab closed before it was
// written) are deleted; an unreadable list (a backup restored with another key) loses all of them.
const readList = async (): Promise<MapList> => {
  const sealed = await kv.get<Sealed>(mapKeys.list);
  let list: MapList = { pieces: {} };

  try {
    if (sealed && vault.vaultKey) {
      list = await unsealJson<MapList>(vault.vaultKey, sealed);
    }
  } catch {
    await kv.deletePrefix(mapKeys.all);

    return list;
  }

  const known = new Set(Object.values(list.pieces).map(piece => mapKeys.piece(piece.id)));
  const strays = (await kv.keys(mapKeys.pieces)).filter(key => !known.has(key));

  if (strays.length) {
    await kv.batch(strays.map(key => ({ key })));
  }

  return list;
};

const load = (): Promise<State> => {
  const key = vault.vaultKey;

  if (!key) {
    return Promise.reject(new Error('Identity is locked'));
  }

  if (!loading || !current || current.key !== key || current.mode !== vault.mode) {
    const temporary = vault.mode === ProtectionMode.Temporary;

    current = null;
    loading = (temporary ? Promise.resolve({ pieces: {} }) : readList()).then((list) => {
      current = { key, mode: vault.mode, list, memory: temporary ? new Map() : null };

      return current;
    });
    loading.catch(() => {
      loading = null;
    });
  }

  return loading;
};

const saveList = (state: State) => {
  window.clearTimeout(saveTimer);

  if (state.memory) {
    return;
  }

  saveTimer = window.setTimeout(() => {
    if (current === state) {
      void sealJson(state.key, state.list).then(sealed => kv.set(mapKeys.list, sealed)).catch(() => undefined);
    }
  }, SAVE_LIST_DELAY_MS);
};

const deleteBytes = (state: State, ids: string[]): Promise<void> => {
  if (state.memory) {
    ids.forEach(id => state.memory?.delete(id));

    return Promise.resolve();
  }

  return kv.batch(ids.map((id): KvWrite => ({ key: mapKeys.piece(id) })));
};

// The saved map: pieces zipped and encrypted like the chats, each unzipped only when a screen needs it.
export const mapStore = {
  // What is saved of `name`, without reading it.
  find: async (name: string): Promise<SavedPiece | undefined> => (await load()).list.pieces[name],
  // Every saved piece's name, with what is known of it.
  all: async (): Promise<Record<string, SavedPiece>> => (await load()).list.pieces,
  // The saved piece, unzipped, or null. Notes that it was seen now.
  read: async (name: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; build: string } | null> => {
    const state = await load();
    const piece = state.list.pieces[name];

    if (!piece) {
      return null;
    }

    try {
      const key = mapKeys.piece(piece.id);
      const sealed = state.memory ? null : await kv.get<Uint8Array<ArrayBuffer>>(key);
      const zipped = state.memory ? state.memory.get(piece.id) : sealed && await openRecord(key, sealed);

      if (!zipped) {
        throw new Error('Not saved');
      }

      const bytes = await toBytes(await inflateBlob(new Blob([zipped]), MAX_PIECE_BYTES));

      piece.seen = Date.now();
      saveList(state);

      return { bytes, build: piece.build };
    } catch {
      if (state.list.pieces[name] === piece) {
        delete state.list.pieces[name];
        saveList(state);
      }

      return null;
    }
  },
  // Saves `bytes` as `name`, in place of what was saved before.
  write: async (name: string, bytes: Uint8Array<ArrayBuffer>, build: string, keep = false): Promise<void> => {
    const state = await load();
    const id = bytesToB64(randomBytes(12));
    const zipped = await toBytes(await deflateBlob(new Blob([bytes])));

    if (state.memory) {
      state.memory.set(id, zipped);
    } else {
      await kv.set(mapKeys.piece(id), await sealRecord(mapKeys.piece(id), zipped));
    }

    if (current !== state) {
      return;
    }

    const before = state.list.pieces[name];

    state.list.pieces[name] = { id, build, seen: Date.now(), size: zipped.byteLength, keep: keep || undefined };
    saveList(state);

    if (before) {
      await deleteBytes(state, [before.id]);
    }
  },
  // The newest map build we know of, and noting a newer one.
  build: async (): Promise<string | undefined> => (await load()).list.build,
  noteBuild: async (build: string): Promise<void> => {
    const state = await load();

    if (state.list.build !== build) {
      state.list.build = build;
      saveList(state);
    }
  },
  // Removes the pieces no screen showed for a month (counted from when one last did).
  removeUnused: async (now = Date.now()): Promise<void> => {
    const state = await load();
    const old = Object.entries(state.list.pieces).filter(([, piece]) => !piece.keep && now - piece.seen > UNUSED_MS);

    if (!old.length) {
      return;
    }

    old.forEach(([name]) => delete state.list.pieces[name]);
    saveList(state);
    await deleteBytes(state, old.map(([, piece]) => piece.id));
  },
  // How much the saved map takes, zipped.
  size: async (): Promise<number> => Object.values((await load()).list.pieces)
    .reduce((sum, piece) => sum + piece.size, 0),
  // Deletes the whole saved map, the world's levels too.
  clear: async (): Promise<void> => {
    const state = await load();

    window.clearTimeout(saveTimer);
    state.list = { pieces: {}, build: state.list.build };
    state.memory?.clear();

    if (!state.memory) {
      await kv.deletePrefix(mapKeys.all);
    }
  },
};

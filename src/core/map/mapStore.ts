import { deflateBlob } from '../compression/deflateBlob.ts';
import { inflateBlob } from '../compression/inflateBlob.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { ProtectionMode } from '../identity/types.ts';
import { vault } from '../identity/vault.ts';
import { data } from '../storage/data.ts';
import { ChangeType, ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';
import { setValue } from '../storage/setValue.ts';
import { MAX_PIECE_BYTES, SAVE_LIST_DELAY_MS, UNUSED_MS } from './config.ts';
import { now } from '../time/now.ts';

// One saved piece: a map piece ("14/8800/5400") or one of the map's files (a font's letters, the icons).
export type SavedPiece = {
  // Where its bytes are saved: a random id, so nothing in storage shows which places were looked at.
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

export type MapList = {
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
  let list: MapList;

  try {
    list = await readValue<MapList>(ValueName.MapList) ?? { pieces: {} };
  } catch {
    await data.write([{ type: ChangeType.ClearMap }]);

    return { pieces: {} };
  }

  const known = new Set(Object.values(list.pieces).map(piece => piece.id));
  const strays = (await data.mapPieceIds()).filter(id => !known.has(id));

  if (strays.length) {
    await data.write([{ type: ChangeType.DeleteMapPieces, ids: strays }]);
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
      void data.write([setValue(ValueName.MapList, state.list)]).catch(() => undefined);
    }
  }, SAVE_LIST_DELAY_MS);
};

const deleteBytes = (state: State, ids: string[]): Promise<void> => {
  if (state.memory) {
    ids.forEach(id => state.memory?.delete(id));

    return Promise.resolve();
  }

  return data.write([{ type: ChangeType.DeleteMapPieces, ids }]);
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
      const zipped = state.memory ? state.memory.get(piece.id) : await data.mapPiece(piece.id);

      if (!zipped) {
        throw new Error('Not saved');
      }

      const bytes = await toBytes(await inflateBlob(new Blob([zipped]), MAX_PIECE_BYTES));

      piece.seen = now();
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
      await data.write([{ type: ChangeType.PutMapPiece, id, bytes: zipped }]);
    }

    if (current !== state) {
      return;
    }

    const before = state.list.pieces[name];

    state.list.pieces[name] = { id, build, seen: now(), size: zipped.byteLength, keep: keep || undefined };
    saveList(state);

    if (before) {
      await deleteBytes(state, [before.id]);
    }
  },
  // Takes a piece of a backup's map, `bytes` as it was saved (zipped), unless this device's own was seen later.
  adopt: async (name: string, piece: Omit<SavedPiece, 'id'>, bytes: Uint8Array<ArrayBuffer>): Promise<void> => {
    const state = await load();

    const isNewer = () => (state.list.pieces[name]?.seen ?? -Infinity) < piece.seen;

    // A temporary identity's map is only what it looked at itself.
    if (state.memory || !isNewer()) {
      return;
    }

    const id = bytesToB64(randomBytes(12));

    await data.write([{ type: ChangeType.PutMapPiece, id, bytes }]);

    // Loaded anew, or looked at, meanwhile.
    if (current !== state || !isNewer()) {
      await data.write([{ type: ChangeType.DeleteMapPieces, ids: [id] }]);

      return;
    }

    const before = state.list.pieces[name];

    state.list.pieces[name] = { ...piece, id };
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
  removeUnused: async (time = now()): Promise<void> => {
    const state = await load();
    const old = Object.entries(state.list.pieces).filter(([, piece]) => !piece.keep && time - piece.seen > UNUSED_MS);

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
  // The list as it is, and a piece's bytes as saved (zipped) by its id: for a backup.
  list: async (): Promise<MapList> => (await load()).list,
  saved: async (id: string): Promise<Uint8Array<ArrayBuffer> | null> => {
    const state = await load();

    return state.memory ? state.memory.get(id) ?? null : data.mapPiece(id);
  },
  // Deletes the whole saved map, the world's levels too.
  clear: async (): Promise<void> => {
    const state = await load();

    window.clearTimeout(saveTimer);
    state.list = { pieces: {}, build: state.list.build };
    state.memory?.clear();

    if (!state.memory) {
      await data.write([{ type: ChangeType.ClearMap }, setValue(ValueName.MapList, state.list)]);
    }
  },
};

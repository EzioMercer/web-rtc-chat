import { bytesToHex } from '../crypto/bytesToHex.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { newContent } from '../history/newContent.ts';
import { AppError } from '../i18n/AppError.ts';
import { ProtectionMode } from '../identity/types.ts';
import { vault } from '../identity/vault.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { readValue } from '../storage/readValue.ts';
import { setValue } from '../storage/setValue.ts';
import { now } from '../time/now.ts';
import { LIST_EVERY_MS, SPEECH_FILES_URL, SPEECH_LIST_URL } from './config.ts';
import { fetchSpeechFile } from './fetchSpeechFile.ts';
import { readModelList } from './readModelList.ts';
import type { ModelList, SavedModels, SpeechFile } from './types.ts';

type State = {
  key: CryptoKey;
  mode: ProtectionMode | null;
  saved: SavedModels;
  // A temporary identity saves nothing: its files stay in memory until the tab closes.
  memory: Map<string, Blob> | null;
};

// The longest list we believe.
const MAX_LIST_BYTES = 1024 * 1024;

let loading: Promise<State> | null = null;
let current: State | null = null;

// What is saved, with what a temporary identity had in memory when it became a saved one.
const readSaved = async (before: State | null): Promise<SavedModels | null> => {
  if (!before?.memory) {
    return readValue<SavedModels>(ValueName.SpeechModels);
  }

  for (const [id, file] of before.memory) {
    await fileStore.write(id, file);
  }

  await data.write([setValue(ValueName.SpeechModels, before.saved)]);

  return before.saved;
};

const load = (): Promise<State> => {
  const key = vault.vaultKey;

  if (!key) {
    return Promise.reject(new Error('Identity is locked'));
  }

  if (!loading || !current || current.key !== key || current.mode !== vault.mode) {
    const { mode } = vault;
    const temporary = mode === ProtectionMode.Temporary;
    const before = current;

    current = null;
    loading = (temporary ? Promise.resolve(null) : readSaved(before)).then((saved) => {
      current = { key, mode, saved: saved ?? { files: {} }, memory: temporary ? new Map() : null };

      return current;
    });
    loading.catch(() => {
      loading = null;
    });
  }

  return loading;
};

const save = async ({ memory, saved }: State) => {
  if (!memory) {
    await data.write([setValue(ValueName.SpeechModels, saved)]);
  }
};

const remove = async (state: State, name: string) => {
  const file = state.saved.files[name];

  if (!file) {
    return;
  }

  const { [name]: gone, ...files } = state.saved.files;

  state.saved = { ...state.saved, files };
  state.memory?.delete(gone.id);
  await save(state);

  if (!state.memory) {
    await fileStore.remove([gone.id]);
  }
};

const sha256 = async (file: Blob) => (
  bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())))
);

// The speech engine's files on this device: what every language needs, and the languages (see ModelList). Downloaded
// from Hugging Face, each checked against the fingerprint the list has of it, and kept encrypted.
export const speechModels = {
  // The files here, by name, with their sizes.
  here: async (): Promise<Record<string, { size: number }>> => (await load()).saved.files,
  // What there is to download, as last known; null: never asked.
  known: async (): Promise<ModelList | null> => (await load()).saved.list ?? null,
  // What there is to download: asked for when the list we have is old (`anew`: in any case). When it can't be asked
  // for, the last one does.
  list: async (anew = false): Promise<ModelList> => {
    const state = await load();
    const { list, asked = 0 } = state.saved;

    if (list && !anew && now() - asked < LIST_EVERY_MS) {
      return list;
    }

    try {
      const answer = await fetchSpeechFile(SPEECH_LIST_URL, { most: MAX_LIST_BYTES });
      const fresh = readModelList(JSON.parse(await answer.text()));

      if (!fresh) {
        throw new AppError('speech.down');
      }

      state.saved = { ...state.saved, list: fresh, asked: now() };
      await save(state);

      return fresh;
    } catch (err) {
      if (list && !anew) {
        return list;
      }

      throw err instanceof AppError ? err : new AppError('speech.down');
    }
  },
  // Downloads a file and keeps it, in place of an older one of that name. `onPart`: how much has come (0 to 1).
  download: async ({ name, size, hash }: SpeechFile, onPart: (part: number) => void, signal?: AbortSignal) => {
    const state = await load();
    const file = await fetchSpeechFile(`${SPEECH_FILES_URL}${name}`, {
      signal,
      most: size,
      onBytes: bytes => onPart(bytes / size),
    });

    // Cut off, changed on the way, or replaced since the list was made.
    if (await sha256(file) !== hash) {
      throw new AppError('speech.damaged');
    }

    const id = newContent.id();
    const before = state.saved.files[name];

    try {
      if (state.memory) {
        state.memory.set(id, file);
      } else {
        await fileStore.write(id, file);
      }

      state.saved = {
        ...state.saved,
        files: { ...state.saved.files, [name]: { id, size, count: Math.ceil(size / FILE_CHUNK), hash } },
      };
      await save(state);
    } catch (err) {
      console.warn('The speech engine\'s file could not be saved', err);

      throw new AppError('speech.notSaved');
    } finally {
      newContent.settled(id);
    }

    if (before && !state.memory) {
      await fileStore.remove([before.id]);
    }
  },
  // A file that is here, as it came (zipped).
  read: async (name: string): Promise<Blob> => {
    const { memory, saved } = await load();
    const file = saved.files[name];

    if (!file) {
      throw new Error(`Speech: ${name} is not on this device`);
    }

    const inMemory = memory?.get(file.id);

    if (inMemory) {
      return inMemory;
    }

    const pieces = Array.from({ length: file.count }, (_, n) => (
      fileStore.read({ blob: file.id, size: file.size, count: file.count }, n)
    ));

    return new Blob(await Promise.all(pieces));
  },
  remove: async (name: string) => remove(await load(), name),
};

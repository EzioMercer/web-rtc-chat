import { mapNetwork } from './mapNetwork.ts';
import { mapStore } from './mapStore.ts';

// One of the map's own files (a font's letters, the icons), by its path on OpenFreeMap: the saved copy, else
// downloaded and saved for good (they are small and the same for every place).
export const loadMapFile = async (path: string, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> => {
  const name = `file:${path}`;
  const saved = await mapStore.read(name);

  if (saved) {
    return saved.bytes;
  }

  const bytes = await mapNetwork.file(path, signal);

  await mapStore.write(name, bytes, '', true);

  return bytes;
};

import { MAP_HOST, MAP_INFO_EVERY_MS, MAP_INFO_URL, MAX_PARALLEL, RETRY_FIRST_MS, RETRY_MOST_MS } from './config.ts';
import { fetchMapFile } from './fetchMapFile.ts';
import { MapFetchError } from './MapFetchError.ts';
import { MapStatus } from './MapStatus.ts';
import { mapStore } from './mapStore.ts';

let running = 0;
// Downloads waiting for a free place: what a screen shows goes before what is only got ready (the world's levels,
// the pieces around a place).
const waiting: { now: (() => void)[]; later: (() => void)[] } = { now: [], later: [] };
let status = MapStatus.Fine;
let failures = 0;
let retryAt = 0;
const listeners = new Set<() => void>();
let build: { name: string; at: number } | null = null;
let asking: Promise<string> | null = null;

const setStatus = (next: MapStatus) => {
  if (next !== status) {
    status = next;
    listeners.forEach(listener => listener());
  }
};

// Back online: try at once, without waiting out the pause.
window.addEventListener('online', () => {
  failures = 0;
  retryAt = 0;
  setStatus(MapStatus.Fine);
});

window.addEventListener('offline', () => setStatus(MapStatus.Offline));

// Waits for a free place among the downloads running at once.
const turn = async (later: boolean) => {
  if (running >= MAX_PARALLEL) {
    await new Promise<void>(resolve => waiting[later ? 'later' : 'now'].push(resolve));
  }

  running += 1;
};

const done = () => {
  running -= 1;
  (waiting.now.shift() ?? waiting.later.shift())?.();
};

// Downloads `url`: at most MAX_PARALLEL at once, and after a failure nothing for a while (seconds at first, then
// longer, up to minutes), so a map that can't load doesn't keep asking.
const get = async (url: string, signal?: AbortSignal, later = false): Promise<Uint8Array<ArrayBuffer>> => {
  if (performance.now() < retryAt) {
    throw new MapFetchError(status === MapStatus.Fine ? MapStatus.Down : status);
  }

  await turn(later);

  try {
    // Checked once its turn comes: it may have waited while the device went offline.
    if (!navigator.onLine) {
      setStatus(MapStatus.Offline);
      throw new MapFetchError(MapStatus.Offline);
    }

    const bytes = await fetchMapFile(url, signal);

    failures = 0;
    retryAt = 0;
    setStatus(MapStatus.Fine);

    return bytes;
  } catch (err) {
    if (err instanceof MapFetchError) {
      failures += 1;
      retryAt = performance.now() + Math.min(RETRY_MOST_MS, RETRY_FIRST_MS * 2 ** (failures - 1));
      setStatus(err.why);
    }

    throw err;
  } finally {
    done();
  }
};

// The current map build's name, from OpenFreeMap (asked at most once an hour), else the last one we heard of.
const currentBuild = async (): Promise<string> => {
  if (build && performance.now() - build.at < MAP_INFO_EVERY_MS) {
    return build.name;
  }

  asking ??= get(MAP_INFO_URL)
    .then((bytes) => {
      const info = JSON.parse(new TextDecoder().decode(bytes)) as { tiles?: unknown };
      const name = Array.isArray(info.tiles) && typeof info.tiles[0] === 'string'
        ? info.tiles[0].match(/\/planet\/([\w-]+)\//)?.[1]
        : undefined;

      if (!name) {
        throw new MapFetchError(MapStatus.Down);
      }

      build = { name, at: performance.now() };
      void mapStore.noteBuild(name);

      return name;
    })
    .catch(async (err: unknown) => {
      const saved = await mapStore.build();

      if (!saved) {
        throw err;
      }

      return saved;
    })
    .finally(() => {
      asking = null;
    });

  return asking;
};

// The map's downloads from OpenFreeMap.
export const mapNetwork = {
  // How downloads go now, and a way to hear when that changes (returns the way to stop).
  status: () => status,
  watch: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  currentBuild,
  // One piece of the map, from the current build; also says which build it is. `later`: only getting it ready, so
  // it waits for what a screen shows.
  piece: async (z: number, x: number, y: number, signal?: AbortSignal, later = false) => {
    const name = await currentBuild();
    const bytes = await get(`${MAP_HOST}/planet/${name}/${z}/${x}/${y}.pbf`, signal, later);

    return { bytes, build: name };
  },
  // One of the map's other files (fonts' letters, icons), by its path on OpenFreeMap.
  file: (path: string, signal?: AbortSignal) => get(`${MAP_HOST}/${path}`, signal),
};

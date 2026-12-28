import path from 'node:path';
import type { Clock } from './createClock.ts';
import type { Databases } from './createDatabases.ts';
import type { Network, Page } from './createNetwork.ts';
import type { Workers } from './createWorkers.ts';
import { MemoryBlob, MemoryCompression, MemoryDecompression, MemoryFile, MemoryResponse } from './files.ts';
import { loadScript } from './loadScript.ts';
import { MemoryCanvas, PHOTO } from './pictures.ts';
import type { Film } from './videos.ts';

export type App = typeof import('./app.ts');

// What a device keeps while its pages come and go.
export type Machine = {
  name: string;
  storage: ReturnType<Databases['storage']>;
  // Every random number and key on it.
  random: () => number;
  crypto: object;
  isOnline: () => boolean;
  // What its app said in the console, or downloaded.
  problems: string[];
  downloads: { name: string; blob: MemoryBlob }[];
  position: { lat: number; lng: number };
  // Its storage is full: nothing more can be saved.
  full: boolean;
  // How long it takes to read a photo (see createImageBitmap).
  drawMs: number;
  film: Film;
};

export type Around = { clock: Clock; network: Network; databases: Databases; workers: Workers };

// The world's time as a test begins.
export const START = Date.UTC(2026, 2, 2, 12, 0, 0, 1);

const describe = (part: unknown) => (part instanceof Error ? part.stack ?? part.message : String(part));

const storageArea = () => {
  const values = new Map<string, string>();

  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
};

// Opens the app on `machine`: a page with its own copy of all the app's code, and a browser around it as far as the
// app needs one without its screens.
export const createPage = async (
  machine: Machine,
  { clock, network, databases, workers }: Around,
) => {
  const page: Page = { alive: true, device: machine.name, online: machine.isOnline };
  const began = clock.now();
  const database = databases.forPage(machine.storage, page, () => machine.full);
  const urls = new Map<string, MemoryBlob>();
  const watches = new Map<number, (position: object) => void>();

  const say = (...parts: unknown[]) => void (page.alive && machine.problems.push(parts.map(describe).join(' ')));

  class PageDate extends Date {
    constructor(...parts: []) {
      if (parts.length) {
        super(...parts);
      } else {
        super(PageDate.now());
      }
    }

    static override now() {
      return START + clock.now();
    }
  }

  class PageUrl extends URL {
    static override createObjectURL(blob: Blob) {
      const url = `blob:${machine.name}/${clock.now()}/${urls.size}`;

      urls.set(url, blob as unknown as MemoryBlob);

      return url;
    }

    // Nothing goes: a test reads what was downloaded after this.
    static override revokeObjectURL() {
      return undefined;
    }
  }

  const place = () => ({
    coords: { latitude: machine.position.lat, longitude: machine.position.lng, accuracy: 10 },
    timestamp: PageDate.now(),
  });

  const timers = {
    setTimeout: (run: () => void, ms = 0) => clock.start(page, run, ms),
    setInterval: (run: () => void, ms = 0) => clock.start(page, run, ms, true),
    clearTimeout: clock.stop,
    clearInterval: clock.stop,
  };

  // Listeners as in a browser; everything else on them is what the app looks for.
  const window = Object.assign(new EventTarget(), {
    ...timers,
    crypto: machine.crypto,
    location: {
      origin: 'https://app.test',
      href: 'https://app.test/',
      hash: '',
      pathname: '/',
      search: '',
      // The test does it (device.reload).
      reload: () => undefined,
    },
    history: { state: null, replaceState: () => undefined, pushState: () => undefined },
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
  });
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    documentElement: { lang: 'en', dir: 'ltr', dataset: {}, style: {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => {
      const link = { href: '', download: '', click: () => {
        machine.downloads.push({ name: link.download, blob: urls.get(link.href) ?? new MemoryBlob() });
      } };

      return link;
    },
  });
  const navigator = {
    get onLine() {
      return page.online();
    },
    language: 'en',
    languages: ['en'],
    userAgent: 'Test',
    geolocation: {
      watchPosition: (moved: (position: object) => void) => {
        watches.set(watches.size + 1, moved);

        return watches.size;
      },
      clearWatch: (id: number) => watches.delete(id),
    },
    storage: {
      persisted: async () => true,
      persist: async () => true,
      estimate: async () => ({ usage: 1e12, quota: machine.full ? 1e12 : 2e12 }),
    },
  };

  const ask = async (url: string) => {
    if (!page.online() || !url.includes('cloudflare.com/cdn-cgi/trace')) {
      throw new TypeError('Failed to fetch');
    }

    return { ok: true, headers: new Headers(), text: async () => `ts=${((START + clock.now()) / 1000).toFixed(3)}` };
  };

  // Every photo is of the same size (see PHOTO); reading one takes a while.
  const createImageBitmap = async () => {
    await new Promise<void>((resolve) => {
      timers.setTimeout(resolve, machine.drawMs);
    });

    return { ...PHOTO, close: () => undefined };
  };

  const globals = {
    window,
    self: window,
    globalThis: window,
    document,
    navigator,
    location: window.location,
    localStorage: storageArea(),
    indexedDB: database.api,
    IDBKeyRange: databases.IDBKeyRange,
    crypto: machine.crypto,
    performance: { now: () => clock.now() - began, timeOrigin: START + began },
    Date: PageDate,
    // Its own Math.random.
    Math: Object.defineProperty(
      Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math)),
      'random',
      { value: machine.random },
    ),
    ...timers,
    setImmediate: undefined,
    process: undefined,
    console: { error: say, warn: say, log: say, info: say, debug: say },
    URL: PageUrl,
    Blob: MemoryBlob,
    File: MemoryFile,
    Response: MemoryResponse,
    CompressionStream: MemoryCompression,
    DecompressionStream: MemoryDecompression,
    createImageBitmap,
    OffscreenCanvas: MemoryCanvas,
    VideoEncoder: class {},
    testFilm: machine.film,
    fetch: ask,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    RTCPeerConnection: network.peerFor(page),
    WebSocket: undefined,
    testPool: network.poolFor(page),
  };
  const helpers = workers.forPage({ globals, storage: machine.storage, isFull: () => machine.full });
  const everything = { ...globals, Worker: helpers.Worker };
  const run = await loadScript<App>(path.join(import.meta.dirname, 'app.ts'), Object.keys(everything));

  return {
    app: run(...Object.values(everything)),
    // A browser event of the page: 'online', 'pagehide', …
    tell: (type: string) => window.dispatchEvent(new Event(type)),
    show: (visible: boolean) => {
      document.visibilityState = visible ? 'visible' : 'hidden';
      document.dispatchEvent(new Event('visibilitychange'));
    },
    // The device moved: the pages that follow its position hear it.
    moved: () => watches.forEach(moved => moved(place())),
    // The page is gone at once, like a tab closed or an app killed.
    leave: () => {
      page.alive = false;
      helpers.leave();
      database.leave();
      network.changed();
    },
  };
};

// The app's service worker. Four jobs:
// - Keeps the app's own files (code, styles, icons: never chats or anything else), so the app opens at once and
//   offline. Every version of the app comes with a worker of its own (the build writes its file list into FILES), which
//   keeps one whole set: that version's page and all its files. A page is only ever opened from a whole set, so the
//   page and its files are always of the same version, and it opens without asking the site first. The browser looks
//   for a new version of this file after each opening (and when the page asks, see src/core/update/): the new worker
//   downloads its whole set beside the one in use, and the next opening or reload shows it.
//   A language's files (LANGUAGES: its texts and its emoji words) are kept only for the languages the page says are
//   on this device; a new version downloads its own files for those. The map engine's files (MAP) are kept the same
//   way, only while the page says the real map is on, and the speech engine's (SPEECH) only once voice messages are
//   written out on this device.
// - Turns a backup or a big file the page writes piece by piece into a download that goes straight to disk, so it
//   never has to fit in memory. The page sends a MessagePort per download (see
//   src/core/download/openStreamDownload.ts), then opens download/<id> in a hidden frame; this answers with a stream
//   fed from that port, one piece per pull.
// - Plays a big saved video or sound without all of it in memory: the page gives it an address, saved-file/<id> (see
//   src/core/worker/giveAddress.ts), the player asks that address for the parts it needs, and this gets their pieces
//   from the page, which decrypts them one by one. A tab that goes there gets an empty page, which the app draws its
//   player in. Nothing about it is kept here, so the browser may stop this worker at any time.
// - Hears a tap on a notification the page has shown (see src/core/notifications/), and brings the app to the front.

// The app's files, relative to this worker, each language's files by its code, and the build they belong to: its name
// and when it was made. Written by the build (see vite.config.ts); null in the dev server, where nothing is kept.
const FILES = null;
const LANGUAGES = null;
const MAP = null;
const SPEECH = null;
const VERSION = 'dev';
const BUILT = 0;

// Each version's set has a cache of its own, "app-<when it was built>-<version>".
const SET = /^app-(\d+)-/;
const CACHE = `app-${BUILT}-${VERSION}`;
// Where the page is kept: the app's address itself. It is put there last, so a cache that has it is a whole set.
const PAGE = new URL('./', self.location.href).href;
// Where the list of languages on this device is noted, in the cache only (never asked from the site).
const LANGUAGE_NOTE = new URL('./languages-on-device', self.location.href).href;
// Where it is noted whether the real map is on, the same way.
const MAP_NOTE = new URL('./map-on-device', self.location.href).href;
// And whether voice messages are written out here.
const SPEECH_NOTE = new URL('./speech-on-device', self.location.href).href;
const BASE_PATH = new URL('./', self.location.href).pathname;
// The way out when the kept page can't run: in the page's address, it asks for the app as the site has it now (see
// src/core/update/reloadApp.ts and index.html).
const FRESH = 'fresh';
// How long the site gets to answer then (ms), before the kept page opens after all.
const FRESH_WAIT_MS = 10_000;

const downloads = new Map();

// A download that is never opened is forgotten after this long.
const UNUSED_MS = 60_000;

// A file of the app (as listed in FILES or LANGUAGES), as a full address.
const fileUrl = file => new URL(file, self.location.href).href;

const builtAt = cacheName => Number(cacheName.match(SET)?.[1] ?? 0);

// Every version's cache, the newest first.
const cacheNames = async () => (await caches.keys())
  .filter(name => name.startsWith('app-'))
  .sort((a, b) => builtAt(b) - builtAt(a));

// What the page last said (LANGUAGE_NOTE, MAP_NOTE, SPEECH_NOTE): as noted in this version's cache, else in the newest
// that has it.
const noted = async (note) => {
  for (const cacheName of [CACHE, ...await cacheNames()]) {
    const found = await caches.match(note, { cacheName });

    if (found) {
      return found.json().catch(() => null);
    }
  }

  return null;
};

const languagesOnDevice = async () => {
  const codes = await noted(LANGUAGE_NOTE);

  return Array.isArray(codes) ? codes.filter(code => typeof code === 'string' && LANGUAGES[code]) : [];
};

// A file for this version's set. The names under assets/ carry their contents' hash, so a copy an older version kept
// is the same file; the others (icons, the page) keep their names while they change, so the site is asked for them.
const download = async (url) => {
  const hashed = url.startsWith(fileUrl('assets/'));
  const response = (hashed && await caches.match(url)) || await fetch(url, { cache: hashed ? 'default' : 'no-cache' });

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  // The site has the next version by now, or not yet this one everywhere: its page would ask for other files than
  // these.
  if (url === PAGE && !(await response.clone().text()).includes(`<meta name="version" content="${VERSION}">`)) {
    throw new Error('The page on the site is of another version');
  }

  return response;
};

// Keeps this version's whole set: its files, the map engine's while the real map is on, the speech engine's while voice
// messages are written out, and the files of the languages on this device; those no longer used are dropped. Throws
// when something couldn't be downloaded; what is there already is left for the next try.
const keepSet = async () => {
  const cache = await caches.open(CACHE);
  const languages = await languagesOnDevice();
  const map = await noted(MAP_NOTE) === true;
  const speech = await noted(SPEECH_NOTE) === true;
  const kept = new Set((await cache.keys()).map(request => request.url));
  const unused = [
    ...(map ? [] : MAP),
    ...(speech ? [] : SPEECH),
    ...Object.entries(LANGUAGES).flatMap(([code, files]) => (languages.includes(code) ? [] : files)),
  ];

  for (const url of unused.map(fileUrl).filter(url => kept.has(url))) {
    await cache.delete(url);
  }

  // The notes come along from the version before.
  for (const [note, value] of [[LANGUAGE_NOTE, languages], [MAP_NOTE, map], [SPEECH_NOTE, speech]]) {
    if (!await cache.match(note)) {
      await cache.put(note, Response.json(value));
    }
  }

  const wanted = [
    ...FILES,
    ...(map ? MAP : []),
    ...(speech ? SPEECH : []),
    ...languages.flatMap(code => LANGUAGES[code]),
  ].map(fileUrl);

  for (const url of [...wanted, PAGE].filter(url => !kept.has(url))) {
    await cache.put(url, await download(url));
  }
};

let keeping = Promise.resolve();
let toKeep = 0;

// One at a time: what the page says comes in quick succession, and two at once would download the same files twice.
const keepFiles = async () => {
  toKeep += 1;
  keeping = keeping.catch(() => undefined).then(keepSet);

  try {
    await keeping;
  } finally {
    toKeep -= 1;
  }
};

// The older versions' sets, once no page needs them: another tab may still show an older version, waiting for its turn
// (see src/core/tab/claimTab.ts).
const dropOldSets = async () => {
  const tabs = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    .filter(client => client.frameType === 'top-level');

  if (tabs.length > 1) {
    return;
  }

  for (const name of (await cacheNames()).filter(name => builtAt(name) < BUILT)) {
    await caches.delete(name);
  }
};

// The page of the newest whole set. It can be newer than this worker, whose turn ends once that page says it runs (see
// `started`).
const keptPage = async () => {
  for (const cacheName of await cacheNames()) {
    const found = await caches.match(PAGE, { cacheName });

    if (found) {
      return found;
    }
  }

  return undefined;
};

// DevTools' "Disable cache", as the requests of its page say it.
const NO_CACHE = ['reload', 'no-store'];

// Whether the site is to be asked although there is a kept copy: the page's address says so, or its cache is disabled.
const asksFresh = (request, address) => NO_CACHE.includes(request.cache)
  || (Boolean(address) && new URL(address).searchParams.has(FRESH));

// The site's answer, or the kept copy when it can't be reached or has none (or, with a kept copy, doesn't answer in
// time: once it does, a big file on a slow network takes as long as it needs).
const fromSite = async (ask, kept) => {
  const late = new AbortController();
  const timer = kept && setTimeout(() => late.abort(), FRESH_WAIT_MS);

  try {
    const response = await ask(late.signal);

    return response.ok ? response : kept ?? response;
  } catch (err) {
    if (kept) {
      return kept;
    }

    throw err;
  } finally {
    clearTimeout(timer);
  }
};

// The page: the kept one at once. From the site when none is kept yet (the first visit) or it is asked for.
const page = async (request) => {
  const kept = await keptPage();

  return kept && !asksFresh(request, request.url)
    ? kept
    : fromSite(signal => fetch(PAGE, { cache: 'no-cache', credentials: 'same-origin', signal }), kept);
};

// Any other file of the app: the kept copy at once, whichever version's page asks (the names under assets/ are of one
// content only). From the site when it isn't kept (and kept from now on, if there is room) or for a page that asked to
// come from there: the kept copy could be what is broken.
const appFile = async (request) => {
  const kept = await caches.match(request.url, { cacheName: CACHE }) ?? await caches.match(request.url);
  const fresh = asksFresh(request, request.referrer);

  if (kept && !fresh) {
    return kept;
  }

  const response = await fromSite(signal => fetch(request, fresh ? { cache: 'no-cache', signal } : { signal }), kept);

  if (response !== kept && response.ok) {
    const copy = response.clone();
    const cache = await caches.open(CACHE);

    await cache.put(request.url, copy).catch(() => undefined);
  }

  return response;
};

self.addEventListener('install', (event) => {
  // The first worker on this device has nothing to wait for: it takes over at once, and downloads the files once the
  // app has started (see `started`), out of its way.
  if (!FILES || !self.registration.active) {
    self.skipWaiting();

    return;
  }

  // A new version: it only counts as installed once its set is whole. A failure (offline, the site between two
  // versions) is tried again the next time the browser looks for a new version.
  event.waitUntil(keepFiles());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// The app runs, and is of this version: this worker takes over if it was waiting, and makes sure the whole set is kept
// (a first try that failed is finished this way), then the older ones go.
const started = async () => {
  void self.skipWaiting();
  await keepFiles();
  await dropOldSets();
};

// Notes what the page says, if it is news, then keeps and drops files by it.
const take = async (note, value) => {
  const cache = await caches.open(CACHE);
  const before = await cache.match(note);

  if (before && await before.text() === JSON.stringify(value)) {
    return;
  }

  await cache.put(note, Response.json(value));

  // While the app is still starting, `started` does it.
  if (toKeep || await cache.match(PAGE)) {
    await keepFiles();
  }
};

// What the page says (see src/core/worker/tellWorkers.ts).
const MESSAGES = {
  // The app runs, of this version.
  started: version => (version === VERSION ? started() : undefined),
  // The languages on this device.
  languages: codes => take(LANGUAGE_NOTE, codes.filter(code => typeof code === 'string')),
  // Whether the real map is on.
  map: on => take(MAP_NOTE, on === true),
  // Whether voice messages are written out on this device.
  speech: on => take(SPEECH_NOTE, on === true),
};

self.addEventListener('message', (event) => {
  const about = Object.keys(MESSAGES).find(key => event.data?.[key] !== undefined);

  if (about) {
    if (FILES) {
      event.waitUntil(Promise.resolve(MESSAGES[about](event.data[about])).catch(() => undefined));
    }

    return;
  }

  const { id, name, size } = event.data ?? {};
  const port = event.ports[0];

  if (typeof id !== 'string' || typeof name !== 'string' || !port) {
    return;
  }

  downloads.set(id, { name, size, port });
  setTimeout(() => downloads.delete(id), UNUSED_MS);
  port.postMessage({ ready: true });
});

// How long the app's tabs get to say which of them runs the app (ms).
const ANSWER_MS = 1000;

// Tells a tab of the app that the notification was tapped. Resolves with that tab if it answers: one that waits for its
// turn doesn't (see src/core/notifications/watchOpenedNotices.ts).
const tell = (client, tag) => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();

  port1.onmessage = () => resolve(client);
  client.postMessage({ noticeOpened: tag }, [port2]);
});

// The app comes to the front, showing what the notification was about; it is opened if it was closed meanwhile.
const openFrom = async (tag) => {
  const tabs = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    .filter(client => client.frameType === 'top-level');

  if (!tabs.length) {
    await self.clients.openWindow(PAGE);

    return;
  }

  const tab = await Promise.race([
    ...tabs.map(client => tell(client, tag)),
    new Promise(resolve => setTimeout(() => resolve(tabs[0]), ANSWER_MS)),
  ]);

  await tab.focus();
};

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openFrom(event.notification.tag).catch(() => undefined));
});

// The app's own files, and nothing else: other requests (the version check, relays, TURN) go to the network as
// usual, untouched.
const isAppFile = (request) => {
  const url = new URL(request.url);

  return request.method === 'GET'
    && url.origin === self.location.origin
    && url.pathname.startsWith(BASE_PATH)
    && (request.mode === 'navigate'
      || url.pathname.startsWith(`${BASE_PATH}assets/`)
      || [...FILES, ...MAP, ...SPEECH].some(file => new URL(file, self.location.href).pathname === url.pathname));
};

// A file's name for the browser's download, in any language (RFC 8187), and its plain letters for one that can't read
// that. A name can come from someone else, broken letters and all.
const attachment = (name) => {
  const whole = encodeURIComponent(name.toWellFormed())
    .replace(/['()*]/g, letter => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`);

  return `attachment; filename="${name.replace(/[^\w.-]/g, '_')}"; filename*=UTF-8''${whole}`;
};

// What the page writes into the download's port, one piece per pull.
const downloaded = ({ name, size, port }) => {
  const stream = new ReadableStream({
    start: (controller) => {
      port.onmessage = ({ data }) => {
        if (data === 'end') {
          controller.close();
        } else if (data === 'abort') {
          controller.error(new Error('Download stopped'));
        } else {
          controller.enqueue(new Uint8Array(data));
        }
      };
    },
    pull: () => port.postMessage({ pull: true }),
    cancel: () => port.postMessage({ cancelled: true }),
  }, { highWaterMark: 4 });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': attachment(name),
      ...(size === undefined ? {} : { 'Content-Length': String(size) }),
      'Cache-Control': 'no-store',
    },
  });
};

// How long the page gets to say that it has a file (ms): it can be busy, on a slow phone.
const FILE_ANSWER_MS = 10_000;

// Asks the app's tabs for the file with the address `id`. Resolves with what it is and the port its pieces come
// through, or null: no tab has it (any more).
const findFile = async (id) => {
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

  return new Promise((resolve) => {
    setTimeout(() => resolve(null), FILE_ANSWER_MS);

    for (const tab of tabs) {
      const { port1, port2 } = new MessageChannel();

      port1.onmessage = ({ data }) => resolve({ ...data, port: port1 });
      tab.postMessage({ file: id }, [port2]);
    }
  });
};

// The part of a file a player asks for ("bytes=0-", "bytes=500-999", "bytes=-500"), as its first and last byte. All
// of it without a question; null when the file has no such part.
const askedPart = (range, size) => {
  const asked = range?.match(/^bytes=(?:(\d+)-(\d*)|-(\d+))$/);

  if (!asked) {
    return { first: 0, last: size - 1 };
  }

  const [, from, to, end] = asked;
  const first = from ? Number(from) : Math.max(0, size - Number(end));
  const last = to ? Math.min(Number(to), size - 1) : size - 1;

  return first <= last ? { first, last } : null;
};

// Bytes `first` to `last` of a file, piece by piece as they are used: one ahead at most.
const filePart = ({ port, piece }, first, last) => {
  let n = Math.floor(first / piece);

  return new ReadableStream({
    pull: controller => new Promise((resolve) => {
      port.onmessage = ({ data }) => {
        if (!data) {
          controller.error(new Error('The file could not be read'));
          port.close();
          resolve();

          return;
        }

        const start = n * piece;

        controller.enqueue(data.subarray(Math.max(0, first - start), last + 1 - start));
        n += 1;

        if (n * piece > last) {
          controller.close();
          port.close();
        }

        resolve();
      };
      port.postMessage(n);
    }),
    cancel: () => port.close(),
  });
};

const savedFile = async (id, range) => {
  const file = await findFile(id);

  if (!file) {
    return new Response(null, { status: 404 });
  }

  const { size, type, port } = file;
  const part = askedPart(range, size);

  if (!part) {
    port.close();

    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }

  const { first, last } = part;

  return new Response(filePart(file, first, last), {
    status: range ? 206 : 200,
    headers: {
      'Content-Type': type,
      'Content-Length': String(last - first + 1),
      'Accept-Ranges': 'bytes',
      ...(range ? { 'Content-Range': `bytes ${first}-${last}/${size}` } : {}),
      // Never kept by the browser, and never taken for anything but its type.
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const [, kind, id] = new URL(request.url).pathname.match(/\/(download|saved-file)\/([\w-]+)$/) ?? [];

  if (kind === 'download') {
    const download = downloads.get(id);

    downloads.delete(id);
    event.respondWith(download ? downloaded(download) : new Response(null, { status: 404 }));
  } else if (kind === 'saved-file' && request.mode === 'navigate') {
    // A tab for it: an empty page, which the app draws its player in (see src/features/player/playInTab.tsx).
    event.respondWith(new Response('<!doctype html><meta charset="utf-8">', {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    }));
  } else if (kind === 'saved-file') {
    event.respondWith(savedFile(id, request.headers.get('range')));
  } else if (FILES && isAppFile(request)) {
    event.respondWith(request.mode === 'navigate' ? page(request) : appFile(request));
  }
});

// The real map (Settings → Maps), with OpenFreeMap's real pieces: nothing is downloaded with the drawn map (the
// default) and its hint in the send window; then, in Chromium, a bubble's tap opening the real map, pieces saved
// encrypted under random names and never downloaded twice, the world's first levels, a moving live place, one map
// date per screen, choosing a place to send, offline (saved pieces, and before anything was saved), removing pieces
// unseen for a month, and deleting the saved map; then the map window in Firefox and WebKit. With screenshots if a
// folder is given. It reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-map.mjs [shots folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2] ?? null;
const MAP_HOST = 'tiles.openfreemap.org';
const BAKU = { latitude: 40.4093, longitude: 49.8671, accuracy: 12 };
const PHONE = { width: 390, height: 800 };

const { check, finish, note, section } = report;

const user = async (engine) => {
  // Behind a proxy (as in the cloud container) the browser reaches OpenFreeMap through it; the app stays local.
  const proxy = process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }
    : undefined;
  const browser = await engine.launch({ proxy });
  const context = await browser.newContext({
    colorScheme: 'light',
    viewport: PHONE,
    geolocation: BAKU,
    permissions: ['geolocation'],
  });
  const page = await context.newPage();
  const asked = [];

  page.on('request', (request) => {
    if (request.url().includes(MAP_HOST)) {
      asked.push(request.url());
    }
  });
  page.on('pageerror', err => note(`[error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();

  return { browser, context, page, asked };
};

// Opens the manual chat (marked connected, so the paper clip works) with their one-time place and a live one.
const chat = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');
    const chatSlice = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
    const now = Date.now();

    const add = message => store.dispatch(chatSlice.locationAdded({
      key: MANUAL_KEY,
      message: { kind: 2, lat: 40.4093, lng: 49.8671, accuracy: 12, ...message },
    }));

    store.dispatch(manual.connected([]));
    add({ id: 'p.there', from: 'peer', at: now - 600000, lat: 40.3777, lng: 49.892, accuracy: 80 });
    add({ id: 'live', from: 'me', at: now - 300000, liveUntil: now + 600000, updatedAt: now - 5000 });
  });
};

const app = (page, script, arg) => page.evaluate(script, arg);

const mapChoice = page => app(page, async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().settings.map;
});

const chooseMap = (page, real) => app(page, async (value) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { mapChosen } = await import('/web-rtc-chat/src/store/settings/settingsSlice.ts');

  store.dispatch(mapChosen(value));
}, real ? 1 : 0);

const saved = page => app(page, async () => {
  const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');
  const all = await mapStore.all();

  return { names: Object.keys(all), pieces: all, size: await mapStore.size() };
});

const pieceRequests = asked => asked.filter(url => url.endsWith('.pbf') && url.includes('/planet/'));

const waitFor = async (test, ms = 20000) => {
  const end = Date.now() + ms;

  while (Date.now() < end) {
    if (await test()) {
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  return false;
};

const shot = async (page, name) => {
  if (SHOTS) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const openBubble = async (page) => {
  await page.getByRole('link', { name: 'Open in a maps app' }).first().click();
};

const mapDrawn = page => waitFor(() => page.getByText(/^Map of /).isVisible(), 20000);

const closeWindow = page => page.getByRole('button', { name: 'Close' }).last().click();

// Offline as the app sees it: OpenFreeMap unreachable and the browser saying so. (The browser's own offline switch
// would also cut off the dev server, which serves MapLibre's worker; the built app's worker file comes from sw.js.)
const setOffline = async ({ context, page }, offline) => {
  if (offline) {
    await context.route(new RegExp(MAP_HOST), route => route.abort('internetdisconnected'));
  } else {
    await context.unroute(new RegExp(MAP_HOST));
  }

  await page.evaluate((value) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => !value });
    window.dispatchEvent(new Event(value ? 'offline' : 'online'));
  }, offline);
};

const drawnMap = async () => {
  section('drawn map (the default)');

  const a = await user(chromium);

  try {
    check(await mapChoice(a.page) === null, 'not chosen yet');
    await chat(a.page);
    await a.page.getByRole('button', { name: 'Attach' }).click();
    await a.page.getByRole('menuitem', { name: 'Location', exact: true }).click();
    await a.page.getByText('Accurate to').waitFor({ timeout: 15000 });
    check(await a.page.getByText('This map is drawn.').isVisible(), 'the hint says the map is drawn');
    await shot(a.page, 'drawn-hint');
    await a.page.getByRole('button', { name: 'Keep the drawn map' }).click();
    check(await mapChoice(a.page) === 0, 'keeping the drawn map is a choice');
    check(!await a.page.getByText('This map is drawn.').isVisible(), 'the hint is gone once chosen');
    await closeWindow(a.page);

    // A tap on a bubble opens Google Maps in a new tab, as before.
    await a.context.route(/google\.com/, route => route.fulfill({ body: 'maps' }));

    const opened = a.context.waitForEvent('page', { timeout: 5000 }).catch(() => null);

    await openBubble(a.page);

    const tab = await opened;

    check(tab?.url().startsWith('https://www.google.com/maps/') === true, 'a tap opens a maps app');
    await tab?.close();
    check(a.asked.length === 0, `nothing asked of OpenFreeMap (${a.asked.length})`);
  } finally {
    await a.browser.close();
  }
};

const realMap = async () => {
  section('real map in Chromium');

  const a = await user(chromium);

  try {
    await a.page.getByRole('button', { name: 'Settings' }).click();
    await a.page.getByRole('button', { name: 'Maps' }).click();
    check(await a.page.getByText('No map saved.').isVisible(), 'nothing saved yet');
    await a.page.getByText('Real map', { exact: true }).click();
    check(await mapChoice(a.page) === 1, 'the real map is chosen');
    await shot(a.page, 'settings-maps');
    check(a.asked.length === 0, 'choosing it downloads nothing');
    await a.page.getByRole('button', { name: 'Close' }).last().click();
    await chat(a.page);

    // Their one-time place, on the real map.
    await openBubble(a.page);
    check(await mapDrawn(a.page), 'the bubble opens the real map, with its date');
    check(await a.page.getByRole('button', { name: 'Open in a maps app' }).isVisible(), 'Open in a maps app is there');

    const streets = async () => (await saved(a.page)).names.some(name => name.startsWith('14/'));

    check(await waitFor(streets), 'street pieces are saved');
    check(a.asked.every(url => new globalThis.URL(url).host === MAP_HOST), 'only OpenFreeMap is asked');
    await shot(a.page, 'map-window');

    // Saved under random names, the list of them encrypted: storage doesn't show which places.
    const keys = await app(a.page, async () => {
      const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

      return { keys: await data.mapPieceIds() };
    });

    await waitFor(async () => (await app(a.page, async () => {
      const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

      return Boolean(await data.value(5));
    })), 8000);
    check(keys.keys.length > 0 && keys.keys.every(key => /^[\w-]{16}$/.test(key)), 'pieces under random names');
    check(!JSON.stringify(keys).includes('14/'), 'no place in storage keys');

    // The world's first levels come once, after what the screen needs.
    check(await waitFor(async () => (await saved(a.page)).names.filter(name => /^[0-4]\//.test(name)).length === 341, 120000), 'the world\'s 341 pieces are saved');

    const { size } = await saved(a.page);

    note(`saved: ${(size / 1e6).toFixed(1)} MB`);
    check(size > 10e6 && size < 60e6, `the world is about 30 MB (${(size / 1e6).toFixed(1)} MB)`);
    await closeWindow(a.page);

    // Opened again: nothing downloaded twice.
    const before = pieceRequests(a.asked).length;

    await openBubble(a.page);
    check(await mapDrawn(a.page), 'opens again');
    await a.page.waitForTimeout(2000);

    const again = pieceRequests(a.asked).length - before;

    check(again === 0, `nothing downloaded again (${again})`);
    await closeWindow(a.page);

    // One map date per screen: a screen of pieces from a build older than a month is downloaded again, all at once.
    await app(a.page, async () => {
      const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');

      for (const name of Object.keys(await mapStore.all()).filter(key => /^([5-9]|1\d)\//.test(key))) {
        const piece = await mapStore.read(name);

        await mapStore.write(name, piece.bytes, '20000101_000000_pt');
      }
    });

    await openBubble(a.page);

    const isNew = async () => Object.entries((await saved(a.page)).pieces)
      .some(([name, piece]) => /^([5-9]|1\d)\//.test(name) && piece.build !== '20000101_000000_pt');

    check(await waitFor(isNew), 'an old map on the screen is renewed');
    await closeWindow(a.page);

    // Their live location joins ours on the map (one place per person), and glides as it moves.
    const live = (script, arg) => app(a.page, async ([body, value]) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');
      const chatSlice = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');

      return new Function('store', 'key', 'chat', 'value', body)(store, MANUAL_KEY, chatSlice, value);
    }, [script, arg]);

    await live(`store.dispatch(chat.locationAdded({ key, message: { kind: 2, id: 'p.live', from: 'peer',
      at: Date.now() - 60000, liveUntil: Date.now() + 900000, updatedAt: Date.now(), lat: 40.39, lng: 49.85,
      accuracy: 10 } }))`);
    await a.page.getByRole('link', { name: 'Open in a maps app' }).nth(1).click();
    check(await mapDrawn(a.page), 'our live location on the real map');

    const both = async () => await a.page.locator('.maplibregl-marker').count() === 2;

    check(await waitFor(both, 5000), 'ours and their live location, one place each');

    const where = () => a.page.locator('.maplibregl-marker').nth(1).evaluate(el => el.style.transform);

    const was = await where();

    await live(`store.dispatch(chat.locationChanged({ key, id: 'p.live', change: { lat: 40.392, lng: 49.853,
      updatedAt: Date.now() } }))`);
    check(await waitFor(async () => await where() !== was, 3000), 'their place moves');
    await shot(a.page, 'map-live');

    // The credit is always shown, with the date: OpenStreetMap's terms don't allow hiding it until someone asks.
    check(await a.page.getByRole('link', { name: '© OpenStreetMap' }).isVisible(), 'the credit is shown');

    // The device in dark mode: the same map, recoloured at once, and the text over it light.
    const dateColor = () => a.page.getByText(/^Map of /).evaluate(el => getComputedStyle(el).color);

    const light = await dateColor();

    await a.page.emulateMedia({ colorScheme: 'dark' });
    check(await waitFor(async () => await dateColor() !== light, 3000), 'dark mode recolours the map\'s date');
    await a.page.waitForTimeout(500);
    await shot(a.page, 'map-dark');
    await a.page.emulateMedia({ colorScheme: 'light' });
    await closeWindow(a.page);

    // Choosing a place: the place under the pin is sent, without an accuracy.
    await a.page.getByRole('button', { name: 'Attach' }).click();
    await a.page.getByRole('menuitem', { name: 'Location', exact: true }).click();
    await a.page.getByText('Accurate to').waitFor({ timeout: 15000 });
    check(!await a.page.getByText('This map is drawn.').isVisible(), 'no hint with the real map');
    await shot(a.page, 'send-mine');

    const box = await a.page.locator('.maplibregl-canvas').boundingBox();

    const drag = async () => {
      await a.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await a.page.mouse.down();
      await a.page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2 - 80, { steps: 8 });
      await a.page.mouse.up();
      await a.page.waitForTimeout(800);
    };

    // Moving the map by hand chooses a place; the map's button brings us back to sending where we are.
    await drag();
    check(await a.page.getByRole('button', { name: 'Send this place' }).isVisible(), 'a drag chooses a place');
    await a.page.getByRole('button', { name: 'Back to where you are' }).click();
    check(await a.page.getByRole('button', { name: 'Send my location' }).isVisible(), 'the button brings us back');
    await drag();
    await shot(a.page, 'choose-place');
    await a.page.getByRole('button', { name: 'Send this place' }).click();

    const sent = await app(a.page, async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');

      return store.getState().chat.conversations[MANUAL_KEY].filter(m => m.kind === 2).at(-1);
    });

    check(sent.accuracy === undefined && Math.abs(sent.lat - BAKU.latitude) > 1e-4, 'the chosen place is sent');

    // Offline: what is saved shows, with a line saying so.
    await setOffline(a, true);
    await openBubble(a.page);
    check(await mapDrawn(a.page), 'offline, the saved map opens');

    const offline = () => a.page.getByText('Offline: showing the saved map').isVisible();

    check(await waitFor(offline, 8000), 'offline line on the map');
    await shot(a.page, 'offline-saved');
    await closeWindow(a.page);
    await setOffline(a, false);

    // Pieces unseen for a month go; the world's stay.
    const left = await app(a.page, async () => {
      const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');

      await mapStore.removeUnused(Date.now() + 31 * 24 * 60 * 60_000);

      return Object.keys(await mapStore.all());
    });

    check(!left.some(name => name.startsWith('14/')), 'street pieces unseen for a month are removed');
    check(left.filter(name => /^[0-4]\//.test(name)).length === 341, 'the world\'s pieces stay');

    // Deleting the saved map, from Settings.
    await a.page.getByRole('button', { name: 'Back to contacts' }).click();
    await a.page.getByRole('button', { name: 'Settings' }).click();
    await a.page.getByRole('button', { name: 'Maps' }).click();
    await a.page.getByText(/^Saved map: /).waitFor();
    await a.page.getByRole('button', { name: 'Delete saved map' }).click();
    check(await a.page.getByText('No map saved.').isVisible(), 'the saved map is deleted');
    check((await saved(a.page)).names.length === 0, 'nothing left');
  } finally {
    await a.browser.close();
  }
};

const firstOffline = async () => {
  section('offline before anything was saved');

  const a = await user(chromium);

  try {
    await chooseMap(a.page, true);
    await chat(a.page);
    await a.context.setOffline(true);
    await openBubble(a.page);

    const why = () => a.page.getByText('Offline: the real map downloads once you\'re back online').isVisible();

    check(await waitFor(why, 8000), 'the drawn map, saying why');
    await shot(a.page, 'offline-first');
  } finally {
    await a.browser.close();
  }
};

const otherEngine = async (label, engine) => {
  section(label);

  const a = await user(engine);

  try {
    await chooseMap(a.page, true);
    await chat(a.page);
    await openBubble(a.page);

    const shown = await waitFor(async () => await a.page.getByText(/^Map of /).isVisible()
      || await a.page.getByText('This device can\'t draw the real map, so a drawn one is shown').isVisible());

    check(shown, `${label}: the real map, or the drawn one saying why`);
    note(`${label}: ${await a.page.getByText(/^Map of /).isVisible() ? 'real map' : 'no WebGL'}`);
    await shot(a.page, `${label}-map-window`);
  } finally {
    await a.browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await drawnMap();
await realMap();
await firstOffline();
await otherEngine('firefox', firefox);
await otherEngine('webkit', webkit);

finish();

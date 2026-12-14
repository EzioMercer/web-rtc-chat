// Finding a place by its address in the Send location window, with the real map on (OpenFreeMap's real pieces).
// Nominatim is answered by the test, so its server is never asked. In Chromium: what a search sends (the words, the
// app's language, a rough area that doesn't give the spot away, no cookies, only the site's address as referrer),
// Enter and the Search button, the places with their distances, a pick moving the map and "Send this place" sending
// it to the other browser, the same search not asked again, two quick searches a second apart, nothing found, the
// service down, offline, no search in live mode or with the drawn map; then in Firefox and WebKit, no search where
// the drawn map shows instead. With screenshots (a phone, an iPhone and an Android phone, Arabic) if a folder is
// given. It reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-place-search.mjs [shots folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2] ?? null;
const BAKU = { latitude: 40.4093, longitude: 49.8671, accuracy: 12 };
const PHONE = { width: 390, height: 800 };
const SEARCH = 'nominatim.openstreetmap.org';
// The places' boxes, as Nominatim gives them: south, north, west, east.
const BAKU_BOX = [40.374, 40.38, 49.835, 49.856];
const MONUMENT_BOX = [40.3711, 40.3713, 49.8369, 49.8371];
const NYC_BOX = [40.755, 40.761, -73.988, -73.983];

const { check, finish, note, section } = report;

// What the test's Nominatim answers, by the words searched.
const nominatim = (words) => {
  const place = (name, lat, lon, line, box) => ({
    place_id: Math.round(lat * 1000),
    lat: String(lat),
    lon: String(lon),
    name,
    display_name: line,
    boundingbox: box.map(String),
  });

  if (/nizami/i.test(words)) {
    // Ten, as Nominatim gives at most for the app's limit, in its order (best match first), not by distance.
    return [
      place('Nizami Street', 40.3777, 49.8452, 'Nizami Street, Sabail, Baku, AZ1000, Azerbaijan', BAKU_BOX),
      place('Nizami Street', 40.6828, 46.3606, 'Nizami Street, Ganja, Azerbaijan', [40.680, 40.686, 46.355, 46.366]),
      place('Nizami Ganjavi Monument', 40.3712, 49.837, 'Nizami Ganjavi Monument, Sabail, Baku', MONUMENT_BOX),
      place('Nizami Street', 40.5897, 49.6686, 'Nizami Street, Sumgait, Azerbaijan', [40.587, 40.592, 49.664, 49.673]),
      place('Nizami Museum of Literature', 40.3693, 49.8355, 'Istiglaliyyat Street, Sabail, Baku', MONUMENT_BOX),
      place('Nizami Street', 41.1919, 47.1706, 'Nizami Street, Shaki, Azerbaijan', [41.19, 41.19, 47.17, 47.17]),
      place('Nizami Cinema', 40.3783, 49.8466, 'Nizami Street, Nasimi, Baku', MONUMENT_BOX),
      place('Nizami metro station', 40.3794, 49.8301, 'Nasimi, Baku, Azerbaijan', MONUMENT_BOX),
      place('Nizami Street', 39.2089, 45.4123, 'Nizami Street, Nakhchivan, Azerbaijan', [39.2, 39.21, 45.41, 45.42]),
      place('Nizami Park', 40.4105, 49.8732, 'Narimanov, Baku, Azerbaijan', MONUMENT_BOX),
    ];
  }

  if (/times square/i.test(words)) {
    return [place('Times Square', 40.758, -73.9855, 'Times Square, Manhattan, New York, United States', NYC_BOX)];
  }

  return [];
};

const user = async (engine, name, device = { viewport: PHONE }) => {
  // Behind a proxy (as in the cloud container) the browser reaches OpenFreeMap through it; the app stays local.
  const proxy = process.env.HTTPS_PROXY
    ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }
    : undefined;
  // Browsers hide local addresses behind .local names, which can't be looked up in the cloud container.
  const browser = await engine.launch(engine === chromium
    ? { proxy, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : { proxy });
  const context = await browser.newContext({
    colorScheme: 'light',
    ...device,
    geolocation: BAKU,
    permissions: ['geolocation'],
  });
  const searches = [];

  await context.route(url => url.hostname === SEARCH, async (route) => {
    const request = route.request();
    const words = new globalThis.URL(request.url()).searchParams.get('q') ?? '';

    searches.push({ url: request.url(), headers: await request.allHeaders(), at: Date.now() });

    if (/broken/i.test(words)) {
      await route.fulfill({ status: 503, body: 'down' });

      return;
    }

    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(nominatim(words)) });
  });

  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();

  return { browser, context, page, searches };
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').waitFor({ timeout: 30000 });
};

// The manual chat marked connected (so the paper clip works) without a second browser.
const pretendConnected = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');

  store.dispatch(manual.connected([]));
});

const chooseMap = (page, real) => page.evaluate(async (value) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { mapChosen } = await import('/web-rtc-chat/src/store/settings/settingsSlice.ts');

  store.dispatch(mapChosen(value));
}, real ? 1 : 0);

const setLanguage = (page, language) => page.evaluate(async (code) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { setLanguage: set } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

  await store.dispatch(set(code));
}, language);

// The location messages in the page's store.
const locations = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');

  return (store.getState().chat.conversations[MANUAL_KEY] ?? []).filter(m => m.kind === 2);
});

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
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const openWindow = async (page) => {
  await page.getByRole('button', { name: 'Attach' }).click();
  await page.getByRole('menuitem', { name: 'Location', exact: true }).click();
};

const closeWindow = page => page.getByRole('button', { name: 'Close', exact: true }).click();

const mapDrawn = page => waitFor(() => page.getByText(/^Map of /).isVisible(), 30000);

// Whether `text` shows within a few seconds.
const shows = (page, text) => waitFor(() => page.getByText(text).isVisible(), 5000);

const field = page => page.getByRole('textbox', { name: 'Find a place' });

const rows = page => page.getByRole('list', { name: 'Places found' }).getByRole('button');

const search = async (page, words, how = 'enter') => {
  await field(page).fill(words);

  if (how === 'enter') {
    await field(page).press('Enter');
  } else {
    await page.getByRole('button', { name: 'Search', exact: true }).click();
  }
};

// The box Nominatim gets for Baku: around the grid's point (40.5, 50), never the spot itself.
const roughBox = page => page.evaluate(async (near) => {
  const { roughArea } = await import('/web-rtc-chat/src/core/places/roughArea.ts');

  return roughArea(near).join(',');
}, { lat: BAKU.latitude, lng: BAKU.longitude });

const chromiumSearch = async () => {
  section('search in Chromium');

  const a = await user(chromium, 'a');
  const b = await user(chromium, 'b');

  try {
    await connect(a.page, b.page);
    await chooseMap(a.page, true);
    await openWindow(a.page);
    check(await mapDrawn(a.page), 'the real map shows');
    check(await waitFor(() => field(a.page).isVisible(), 5000), 'the search field shows with the real map');
    check(a.searches.length === 0, 'nothing is asked before Search is pressed');
    await field(a.page).fill('Nizami');
    await a.page.waitForTimeout(1500);
    check(a.searches.length === 0, 'typing asks nothing');
    await shot(a.page, 'search-field');

    // Enter searches.
    await search(a.page, 'Nizami street');
    check(await waitFor(() => rows(a.page).count().then(n => n === 10), 5000), 'Enter finds ten places');

    const asked = a.searches[0];
    const params = asked ? new globalThis.URL(asked.url).searchParams : new URLSearchParams();

    check(params.get('q') === 'Nizami street', 'the words are sent');
    check(params.get('format') === 'jsonv2' && params.get('limit') === '10', 'ten places in Nominatim\'s format');
    check(params.get('accept-language') === 'en', 'in the app\'s language');

    const area = params.get('viewbox');

    check(area === await roughBox(a.page) && params.get('bounded') === '0', `the rough area, outside too (${area})`);
    check(!asked?.url.includes('40.409') && !asked?.url.includes('49.867'), 'the spot itself is never sent');
    check(!asked?.headers.cookie, 'no cookies');
    check(asked?.headers.referer === 'http://localhost:5173/', `only the site's address as referrer (${asked?.headers.referer})`);

    const texts = await rows(a.page).allInnerTexts();

    note(`places: ${texts.map(text => text.replace(/\n/g, ' / ')).join(' | ')}`);

    const meters = texts.map((text) => {
      const [, value, unit] = text.match(/([\d.,]+) (m|km)$/) ?? [];

      return value ? Number(value.replace(/,/g, '')) * (unit === 'km' ? 1000 : 1) : NaN;
    });

    check(meters.every((far, i) => i === 0 || far >= meters[i - 1]), 'nearest first, each with its distance');
    check(/^Nizami Park/.test(texts[0]) && / m$/.test(texts[0]), 'the nearest in metres');
    check(/Nakhchivan/.test(texts[9]) && /\d{3} km$/.test(texts[9]), 'the farthest last, hundreds of km away');
    await shot(a.page, 'search-places');
    // The list scrolls inside itself: its end, to see the rest.
    await rows(a.page).last().scrollIntoViewIfNeeded();
    await shot(a.page, 'search-places-end');

    // A pick moves the map there, and that place is sent.
    await rows(a.page).filter({ hasText: 'AZ1000' }).click();
    check(await rows(a.page).count() === 0, 'a pick closes the list');
    check(await field(a.page).inputValue() === 'Nizami street', 'the words stay');

    const sendPlace = a.page.getByRole('button', { name: 'Send this place' });

    check(await waitFor(() => sendPlace.isVisible(), 3000), 'the button sends the place found');

    const back = a.page.getByRole('button', { name: 'Back to where you are' });

    check(await back.isVisible(), 'the map\'s button can bring us back');
    // The flight, and the pieces there coming.
    await a.page.waitForTimeout(5000);
    await shot(a.page, 'search-picked');
    await sendPlace.click();

    const arrived = await waitFor(async () => {
      const last = (await locations(b.page)).at(-1);

      return last && Math.abs(last.lat - 40.3777) < 1e-4 && Math.abs(last.lng - 49.8452) < 1e-4;
    });

    check(arrived, 'the place found arrives on the other side');

    if (!arrived) {
      const show = async page => JSON.stringify((await locations(page)).map(m => [m.lat, m.lng]));

      note(`ours: ${await show(a.page)}, theirs: ${await show(b.page)}`);
    }

    // The same search again: answered from memory.
    await openWindow(a.page);
    await mapDrawn(a.page);
    await field(a.page).waitFor();

    const before = a.searches.length;

    await search(a.page, 'Nizami street', 'button');
    check(await waitFor(() => rows(a.page).count().then(n => n === 10), 3000), 'the Search button finds them again');
    check(a.searches.length === before, 'the same search isn\'t asked again');

    // Two quick searches go a second apart.
    await search(a.page, 'Times Square');
    await search(a.page, 'Nothing here');
    check(await waitFor(() => a.searches.length === before + 2, 5000), 'both searches are asked');

    const gap = a.searches[before + 1].at - a.searches[before].at;

    check(gap >= 950, `a second between two searches (${gap} ms)`);
    check(await shows(a.page, 'Nothing found. Try other words, or add the city.'), 'the last answer: nothing found');

    await search(a.page, 'Times Square');
    check(await waitFor(() => rows(a.page).first().innerText().then(text => /New York/.test(text)), 3000), 'a place far away is found too');
    note(`Times Square: ${(await rows(a.page).first().innerText()).replace(/\n/g, ' / ')}`);

    await search(a.page, 'broken');
    check(await shows(a.page, 'The search isn\'t answering. Try again later.'), 'the service down says so');
    await shot(a.page, 'search-down');

    const offlineBefore = a.searches.length;

    await a.context.setOffline(true);
    await search(a.page, 'Paris');
    check(await shows(a.page, 'You\'re offline: searching needs the internet.'), 'offline says so');
    check(a.searches.length === offlineBefore, 'offline asks nothing');
    await a.context.setOffline(false);

    // Live mode sends where we are: no search.
    await a.page.getByRole('button', { name: 'Share live location' }).click();
    check(!await field(a.page).isVisible(), 'no search in live mode');
    await closeWindow(a.page);

    // The drawn map: no search.
    await chooseMap(a.page, false);
    await openWindow(a.page);
    await a.page.getByRole('button', { name: 'Send my location' }).waitFor();
    await a.page.waitForTimeout(1000);
    check(!await field(a.page).isVisible(), 'no search with the drawn map');
    await closeWindow(a.page);
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The window on phones and in Arabic, for the eye.
const looks = async () => {
  section('looks');

  // Rows shown by the screen's height: a half row at the end says there is more.
  const screens = [
    ['iphone', devices['iPhone 15'], 4.5],
    ['android', devices['Pixel 7'], 4.5],
    ['computer', { viewport: { width: 1440, height: 960 } }, 6.5],
    ['short', { viewport: { width: 900, height: 560 } }, 2.5],
  ];

  for (const [name, device, expected] of screens) {
    const { browser, page } = await user(chromium, name, { ...device, defaultBrowserType: undefined });

    try {
      await pretendConnected(page);
      await chooseMap(page, true);
      await openWindow(page);
      check(await mapDrawn(page), `${name}: the real map`);
      await search(page, 'Nizami street');
      check(await waitFor(() => rows(page).count().then(n => n === 10), 5000), `${name}: the places`);

      const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

      check(!wide, `${name}: nothing wider than the screen`);

      const list = await page.getByRole('list', { name: 'Places found' }).evaluate((element) => {
        const heights = [...element.querySelectorAll('button')].map(row => row.getBoundingClientRect().height);

        return { shown: element.clientHeight / heights[0], same: heights.every(height => height === heights[0]) };
      });

      check(list.same, `${name}: every row the same height`);
      check(Math.abs(list.shown - expected) < 0.05, `${name}: ${expected} rows shown (${list.shown.toFixed(2)})`);
      await shot(page, `${name}-places`);
    } finally {
      await browser.close();
    }
  }

  const { browser, page } = await user(chromium, 'arabic');

  try {
    await pretendConnected(page);
    await chooseMap(page, true);
    await setLanguage(page, 'ar');
    check(await page.evaluate(() => document.documentElement.dir) === 'rtl', 'Arabic: right to left');
    await page.getByRole('button', { name: 'إرفاق' }).click();
    await page.getByRole('menuitem', { name: 'الموقع', exact: true }).click();

    const arabicField = page.getByRole('textbox', { name: 'ابحث عن مكان' });

    check(await waitFor(() => arabicField.isVisible(), 30000), 'Arabic: the real map, with the search');
    await arabicField.fill('Nizami street');
    await arabicField.press('Enter');
    check(await waitFor(() => page.getByRole('list', { name: 'الأماكن التي عُثر عليها' }).getByRole('button').count()
      .then(n => n === 10), 5000), 'Arabic: the places');
    await page.waitForTimeout(3000);
    await shot(page, 'arabic-places');
  } finally {
    await browser.close();
  }
};

// Firefox and WebKit in the cloud container have no WebGL: the drawn map shows instead, and so no search.
const otherEngines = async () => {
  section('Firefox and WebKit');

  for (const [label, engine] of [['Firefox', firefox], ['WebKit', webkit]]) {
    const { browser, page } = await user(engine, label);

    try {
      await pretendConnected(page);
      await chooseMap(page, true);
      await openWindow(page);

      const real = await mapDrawn(page);

      if (real) {
        check(await waitFor(() => field(page).isVisible(), 5000), `${label}: the real map, with the search`);
      } else {
        const why = page.getByText('This device can\'t draw the real map, so a drawn one is shown');

        check(await why.isVisible(), `${label}: the drawn map, saying why`);
        check(!await field(page).isVisible(), `${label}: no search without the real map`);
      }

      note(`${label}: ${real ? 'real map' : 'no WebGL'}`);
    } finally {
      await browser.close();
    }
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await chromiumSearch();
await looks();
await otherEngines();
finish();

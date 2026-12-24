// Two browsers connect by hand-copied codes (no relays) and share locations: a one-time one, then a live one that
// moves and is stopped (Chromium with Chromium and with WebKit). Then, in each engine (Chromium, Firefox, WebKit)
// and as an iPhone and an Android phone, every kind of location bubble and both share windows are drawn, and tapping
// a place opens it the device's way; with screenshots if a folder is given. (Firefox can't connect to another
// browser in the cloud container, so it is only drawn.)
//   npm run e2e -- location [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { connect } from './lib/connect.mjs';
import { soon } from './lib/soon.mjs';
import { shot } from './lib/shot.mjs';
import { newUser } from './lib/newUser.mjs';
import { openManual } from './lib/openManual.mjs';
import { pause } from './lib/pause.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const { check, section } = report;

const BAKU = { latitude: 40.4093, longitude: 49.8671, accuracy: 12 };
// The app's clock is the world's (see core/time), which can be a second or two off this machine's.
const CLOCK_SLACK_MS = 3000;

// Safari on an iPhone or Mac can share; WebKit on Linux can't, so the Share item is shown as it would be there. Maps
// links are answered here, not sent out.
const asOnDevice = async (context) => {
  await context.addInitScript(() => {
    if (/iPhone|Macintosh/.test(navigator.userAgent) && !navigator.share) {
      navigator.share = async () => undefined;
    }
  });
  await context.route(/google\.com|apple\.com/, route => route.fulfill({ body: 'maps' }));
};

// With the manual connection's pane open. `device`: a viewport, or one of Playwright's phones.
const user = async (engine, name, device) => {
  const opened = await newUser(engine, name, {
    device,
    geolocation: BAKU,
    permissions: ['geolocation'],
    ready: asOnDevice,
  });

  await openManual(opened.page);

  return opened;
};

// The location messages in the page's store.
const locations = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');

  return (store.getState().chat.conversations[MANUAL_KEY] ?? []).filter(m => m.kind === 2);
});

// Runs `body` in the page with the store, the chat's key, the chat slice, sendControl, sendKept and `arg`.
const run = (page, body, arg) => page.evaluate(async ([text, value]) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { sendControl } = await import('/web-rtc-chat/src/core/webrtc/sendControl.ts');
  const { sendKept } = await import('/web-rtc-chat/src/core/webrtc/sendKept.ts');
  const AsyncFunction = (async () => undefined).constructor;
  const body = new AsyncFunction('store', 'key', 'chat', 'sendControl', 'sendKept', 'arg', text);

  return body(store, MANUAL_KEY, chat, sendControl, sendKept, value);
}, [body, arg]);

// The chat's waiting list (see ChatState.waiting).
const waitingIn = page => run(page, 'return store.getState().chat.waiting[key] ?? [];');

// Control types (see ControlType).
const LOCATION = 12;
const MOVE = 13;

// Sends our place once, or (with a duration) live: the window's "Share live location" turns it into the live one,
// whose button of the same name then starts it.
const share = async (page, duration) => {
  await page.getByRole('button', { name: 'Attach' }).click();
  await page.getByRole('menuitem', { name: 'Location', exact: true }).click();

  if (duration) {
    await page.getByRole('button', { name: 'Share live location' }).click();
    await page.getByRole('radio', { name: duration }).click();
    await page.getByRole('button', { name: 'Share live location' }).click();
  } else {
    await page.getByRole('button', { name: 'Send my location' }).click();
  }
};

// Every kind of bubble, put straight into the manual chat (marked connected, so the paper clip works).
const SAMPLES = `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { MANUAL_KEY } = await import('/web-rtc-chat/src/core/webrtc/config.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
  const now = Date.now();
  const place = { lat: 40.4093, lng: 49.8671, accuracy: 12 };
  const add = message => store.dispatch(chat.locationAdded({
    key: MANUAL_KEY,
    message: { kind: 2, ...place, ...message },
  }));

  store.dispatch(manual.connected([]));
  store.dispatch(chat.peerTextReceived({ key: MANUAL_KEY, id: 'p.where', text: 'Where are you?', at: Date.now() }));
  add({ id: 'p.there', from: 'peer', at: now - 600000, lat: 40.3777, lng: 49.892, accuracy: 35 });
  add({ id: 'once', from: 'me', at: now - 500000 });
  add({ id: 'p.ended', from: 'peer', at: now - 4000000, liveUntil: now - 3100000, updatedAt: now - 3100000 });
  add({ id: 'p.live', from: 'peer', at: now - 900000, liveUntil: now + 1500000, updatedAt: now - 20000,
    lat: 40.39, lng: 49.85 });
  add({ id: 'live', from: 'me', at: now - 300000, liveUntil: now + 600000, updatedAt: now - 5000 });
`;

// Opens their one-time place with a tap; the URL of the tab it opened, or null if none opened.
const tapPlace = async (a) => {
  const opened = a.context.waitForEvent('page', { timeout: 3000 }).catch(() => null);

  await a.page.getByRole('link', { name: 'Open in a maps app' }).first().click();

  const tab = await opened;

  if (!tab) {
    return null;
  }

  await tab.waitForLoadState().catch(() => undefined);

  const url = tab.url();

  await tab.close();

  return url;
};

const drawn = async (label, engine, device) => {
  section(`${label}`);

  const a = await user(engine, 'A', device);
  const viewport = a.page.viewportSize();

  try {
    await a.page.evaluate(`(async () => {${SAMPLES}})()`);
    await pause(300);
    check(await a.page.getByText('ENDED', { exact: true }).isVisible(), `${label}: ended live location`);
    check(await a.page.getByRole('button', { name: 'Stop sharing' }).isVisible(), `${label}: ours can be stopped`);
    check(await a.page.getByText('LIVE', { exact: true }).count() === 2, `${label}: two running live badges`);

    const overflow = await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    check(!overflow, `${label}: nothing wider than the screen`);
    // Tall enough to show them all.
    await a.page.setViewportSize({ ...viewport, height: 1900 });
    await shot(a.page, `${label}-bubbles`);
    await a.page.setViewportSize(viewport);

    // A long tap or right click offers the browser's "Copy link": a Google Maps link anyone can open.
    const href = await a.page.getByRole('link', { name: 'Open in a maps app' }).first().getAttribute('href');

    check(href === 'https://www.google.com/maps/search/?api=1&query=40.377700,49.892000', `${label}: link to copy`);

    const agent = await a.page.evaluate(() => navigator.userAgent);

    if (/Android/.test(agent)) {
      // Android's own list of apps opens (geo:); our page stays, with no list of ours.
      check(await tapPlace(a) === null, `${label}: Android picks the app`);
      check(await a.page.getByText('Open with').count() === 0, `${label}: no list of ours on Android`);
    } else if (/iPhone|Macintosh/.test(agent)) {
      // Asked every time: Apple Maps, Google Maps or Share….
      check(await tapPlace(a) === null, `${label}: Apple device asks`);
      await a.page.getByText('Open with').waitFor();
      check(await a.page.getByRole('button', { name: 'Share…' }).isVisible(), `${label}: Share… offered`);
      await shot(a.page, `${label}-open-with`);

      const opened = a.context.waitForEvent('page');

      await a.page.getByRole('link', { name: 'Apple Maps' }).click();

      const tab = await opened;

      check(tab.url().startsWith('https://maps.apple.com/?ll=40.377700,49.892000'), `${label}: opens Apple Maps`);
      await tab.close();
      check(await tapPlace(a) === null && await a.page.getByText('Open with').isVisible(), `${label}: asks again`);
      await a.page.keyboard.press('Escape');
    } else {
      // Other computers: Google Maps in a new tab.
      check((await tapPlace(a))?.startsWith('https://www.google.com/maps/') === true, `${label}: opens Google Maps`);
    }

    await a.page.getByRole('button', { name: 'Attach' }).click();
    await shot(a.page, `${label}-menu`);
    check(
      await a.page.getByRole('menuitem').filter({ hasText: /location/i }).count() === 1,
      `${label}: one location item`,
    );
    await a.page.getByRole('menuitem', { name: 'Location', exact: true }).click();
    await a.page.getByText('Accurate to').waitFor({ timeout: 15000 });
    check(true, `${label}: share window finds the place`);
    await shot(a.page, `${label}-dialog-once`);
    await a.page.keyboard.press('Escape');
    await a.page.getByRole('button', { name: 'Attach' }).click();
    await a.page.getByRole('menuitem', { name: 'Location', exact: true }).click();
    await a.page.getByRole('button', { name: 'Share live location' }).click();
    await a.page.getByText('Accurate to').waitFor({ timeout: 15000 });
    await a.page.getByRole('radio', { name: 'Until I stop' }).click();
    await shot(a.page, `${label}-dialog-live`);
    await a.page.getByRole('button', { name: 'Back', exact: true }).click();
    check(
      await a.page.getByRole('button', { name: 'Send my location' }).isVisible(),
      `${label}: back from live to once`,
    );
  } finally {
    await a.browser.close();
  }
};

const pair = async (label, engineA, engineB, viewport) => {
  section(`${label}`);

  const a = await user(engineA, 'A', viewport);
  const b = await user(engineB, 'B', viewport);

  try {
    await connect(a.page, b.page);

    // A one-time location.
    await share(a.page);
    check(await soon(async () => (await locations(b.page)).length === 1), `${label}: location arrives`);

    const [once] = await locations(b.page);

    check(Math.abs(once.lat - BAKU.latitude) < 1e-6 && once.liveUntil === undefined, `${label}: one-time place`);
    check(await soon(async () => !(await locations(a.page))[0]?.pending), `${label}: confirmed`);

    // A live one, from B this time, which then moves about 300 m north.
    await share(b.page, '15 min');
    check(await soon(async () => (await locations(a.page)).length === 2), `${label}: live arrives`);

    const [, live] = await locations(a.page);

    const left = live.liveUntil - Date.now();

    check(left > 14 * 60_000 && left <= 15 * 60_000 + CLOCK_SLACK_MS, `${label}: 15 min left`);

    // Both sides draw the same streets.
    const streets = page => page.locator('svg rect').last().getAttribute('x');

    check(await streets(a.page) === await streets(b.page), `${label}: same drawing on both sides`);
    check(await soon(async () => !(await locations(b.page))[1].pending), `${label}: its start is confirmed`);
    await b.context.setGeolocation({ ...BAKU, latitude: BAKU.latitude + 0.003 });
    check(
      await soon(async () => Math.abs((await locations(a.page))[1].lat - (BAKU.latitude + 0.003)) < 1e-6),
      `${label}: live location moves`,
    );

    const moved = (await locations(b.page))[1];

    check(!moved.pending && !moved.sent, `${label}: a move waits for no confirmation`);
    check((await waitingIn(b.page)).includes(moved.id), `${label}: the running one is on the waiting list`);
    await shot(a.page, `${label}-chat-receiver`);
    await shot(b.page, `${label}-chat-sender`);

    // B stops it.
    await b.page.getByRole('button', { name: 'Stop sharing' }).click();
    check(await soon(async () => (await locations(a.page))[1].liveUntil <= Date.now()), `${label}: stop arrives`);

    const ended = () => a.page.getByText('ENDED', { exact: true }).isVisible();

    check(await soon(ended, 3000), `${label}: shown as ended`);
    check(
      await soon(async () => (await locations(b.page))[1].stopUntil === undefined),
      `${label}: the stop is confirmed`,
    );

    // A move after the stop (late, or made up) changes nothing: it can't start it again.
    const stopped = (await locations(a.page))[1];

    await run(b.page, 'sendControl(key, { t: arg.t, id: arg.id, lat: 10, lng: 10 });', { t: MOVE, id: moved.id });
    await pause(500);

    const after = (await locations(a.page))[1];

    check(after.lat === stopped.lat && after.liveUntil === stopped.liveUntil, `${label}: a late move is ignored`);

    // A move with the id of their text changes nothing either.
    await run(b.page, `const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
      store.dispatch(sendMessage(key, 'not a place'));`);
    check(await soon(() => run(a.page, `return store.getState().chat.conversations[key]
      .some(m => m.text === 'not a place');`)), `${label}: a text arrives`);

    const textId = await run(b.page, `return store.getState().chat.conversations[key]
      .find(m => m.text === 'not a place').id;`);

    await run(b.page, 'sendControl(key, { t: arg.t, id: arg.id, lat: 10, lng: 10 });', { t: MOVE, id: textId });
    await pause(500);
    check(await run(a.page, `const text = store.getState().chat.conversations[key].find(m => m.text === 'not a place');
      return text.kind === 0 && text.lat === undefined;`), `${label}: a move with a text's id is ignored`);

    await shot(a.page, `${label}-chat-ended`);

    // One until B stops it: it runs on with each send (LIVE_OPEN_MS), with no time left shown.
    await share(b.page, 'Until I stop');
    check(await soon(async () => (await locations(a.page)).length === 3), `${label}: open live arrives`);

    const open = (await locations(a.page))[2];
    const window = open.liveUntil - Date.now();

    check(
      open.open === true && window > 4 * 60_000 && window <= 5 * 60_000 + CLOCK_SLACK_MS,
      `${label}: open live runs 5 min ahead`,
    );
    check(!await a.page.getByText(/ left$/).isVisible(), `${label}: no time left shown`);
    await b.context.setGeolocation({ ...BAKU, latitude: BAKU.latitude + 0.006 });
    check(
      await soon(async () => (await locations(a.page))[2].liveUntil > open.liveUntil + 1000),
      `${label}: a move runs it longer`,
    );
    await shot(a.page, `${label}-chat-open`);
    await b.page.getByRole('button', { name: 'Stop sharing' }).click();
    check(
      await soon(async () => (await locations(a.page))[2].liveUntil <= Date.now()),
      `${label}: open stop arrives`,
    );
    // A live location that already ended when its start first arrives (it waited) shows as ended.
    await run(b.page, 'sendKept(key, { t: arg, id: \'waited\', lat: 40, lng: 49, live: 0 });', LOCATION);
    check(await soon(async () => {
      const late = (await locations(a.page)).find(m => m.id === 'p.waited');

      return late !== undefined && late.liveUntil <= Date.now() + CLOCK_SLACK_MS;
    }), `${label}: a start that already ended is shown as ended`);

    check(
      await soon(async () => !(await waitingIn(a.page)).length && !(await waitingIn(b.page)).length),
      `${label}: once all is confirmed and ended, nothing is left waiting`,
    );

    // Their live location shared until stopped, deleted: it never comes back, not even once the marker is gone
    // (as it goes a minute into a connection after it, see markersAfterOpen).
    await share(b.page, 'Until I stop');
    check(
      await soon(async () => (await locations(a.page)).filter(m => m.liveUntil > Date.now()).length === 1),
      `${label}: another open live arrives`,
    );

    const deleted = (await locations(a.page)).find(m => m.liveUntil > Date.now());

    await run(a.page, `const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');
      store.dispatch(deleteMessage(key, arg));`, deleted.id);
    await run(a.page, 'store.dispatch(chat.markersPassed({ key, ids: [arg] }));', deleted.id);
    check(
      !await run(a.page, 'return store.getState().chat.conversations[key].some(m => m.id === arg);', deleted.id),
      `${label}: deleted, and its marker gone`,
    );
    await b.context.setGeolocation({ ...BAKU, latitude: BAKU.latitude + 0.009 });
    // Sent (at most once in LIVE_MIN_GAP_MS), and got: a text sent after it is here.
    await soon(async () => (await locations(b.page)).some(m => m.lat > BAKU.latitude + 0.008));
    await run(b.page, `const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
      store.dispatch(sendMessage(key, 'after the move'));`);
    await soon(() => run(a.page, `return store.getState().chat.conversations[key]
      .some(m => m.text === 'after the move');`));
    check(
      !await run(a.page, 'return store.getState().chat.conversations[key].some(m => m.id === arg);', deleted.id),
      `${label}: its moves don't bring it back`,
    );
    await b.page.getByRole('button', { name: 'Stop sharing' }).click();

    // A live location of B's with more than 50 messages after it, stopped while its stop can't get through: the stop
    // still goes when the connection is back, from the waiting list.
    const old = { kind: 2, lat: 40.4, lng: 49.8, at: Date.now(), liveUntil: Date.now() + 240_000, open: true };
    const add = 'store.dispatch(chat.locationAdded({ key, message: { ...arg, updatedAt: Date.now() } }));';

    await run(b.page, add, { ...old, id: 'old', from: 'me' });
    await run(a.page, add, { ...old, id: 'p.old', from: 'peer' });

    for (const page of [a.page, b.page]) {
      await run(page, `for (let i = 0; i < 60; i += 1) {
        store.dispatch(chat.addNotice({ key, notice: { key: 'notice.connectionClosed' } }));
      }`);
    }

    await run(b.page, `const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
      const { stopLiveLocation } = await import('/web-rtc-chat/src/store/thunks/location/stopLiveLocation.ts');
      const channel = sessions.get(key).channel;
      const real = channel.send;

      channel.send = () => undefined;
      store.dispatch(stopLiveLocation(key, 'old'));
      // It leaves once this code is done (see sendKept).
      await new Promise(resolve => setTimeout(resolve));
      channel.send = real;`);

    const oldOne = (await locations(b.page)).find(m => m.id === 'old');
    const list = await run(b.page, 'return store.getState().chat.conversations[key].map(m => m.id);');

    const theirs = (await locations(a.page)).find(m => m.id === 'p.old');

    check(
      list.indexOf('old') >= 0 && list.indexOf('old') < list.length - 50,
      `${label}: our old live one is far back`,
    );
    check(oldOne.stopUntil > Date.now() && (await waitingIn(b.page)).includes('old'), `${label}: its stop waits`);
    check(theirs.liveUntil > Date.now(), `${label}: A still sees it live`);
    await run(b.page, `const { sendPending } = await import('/web-rtc-chat/src/store/thunks/chat/sendPending.ts');
      store.dispatch(sendPending(key));`);
    check(
      await soon(async () => (await locations(a.page)).find(m => m.id === 'p.old').liveUntil <= Date.now()),
      `${label}: the stop goes from the waiting list`,
    );
    check(
      await soon(async () => !(await waitingIn(b.page)).includes('old')),
      `${label}: and once confirmed it leaves the list`,
    );
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

const PHONE = { width: 390, height: 780 };
const DESKTOP = { width: 1280, height: 800 };

await runParts({
  'pair chromium chromium': () => pair('chromium-chromium', chromium, chromium, PHONE),
  'pair webkit chromium': () => pair('webkit-chromium', webkit, chromium, PHONE),
  'pair chromium webkit': () => pair('chromium-webkit', chromium, webkit, DESKTOP),
  'drawn iphone': () => drawn('iphone', webkit, devices['iPhone 13']),
  'drawn android': () => drawn('android', chromium, devices['Pixel 7']),
  'drawn firefox phone': () => drawn('firefox-phone', firefox, PHONE),
  'drawn computer': () => drawn('chromium-desktop', chromium, DESKTOP),
  'drawn firefox': () => drawn('firefox-desktop', firefox, DESKTOP),
  'drawn mac': () => drawn('mac-desktop', webkit, DESKTOP),
});

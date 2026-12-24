// Reaching a contact, with the relays played by the test (see lib/fakeRelays.mjs) and the pages' clocks moved ahead by
// it. Two contacts made with an invite, Chromium with Chromium and with WebKit:
// - waiting: a text for someone who is away, its chat closed: tried again every few minutes, less and less often, and
//   once they open the app it arrives at once, whether a relay kept our request (younger or older than an attempt
//   lasts) or none did; with a chat only open, a request every few minutes, not every 30 seconds; both writing while
//   the other is away; both opening the app together.
// - rescue: the network path of an open connection breaks (see lib/breakablePath.mjs) and with it the relay
//   connections, without a word: the same connection goes on over a new path, a call too.
// And in Chromium, Firefox and WebKit, back: coming back to the tab opens no relay connection that works, only the dead
// ones, asks the time only when the clock jumped and the version at most every 10 minutes.
//   npm run e2e -- connect
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { breakablePath } from './lib/breakablePath.mjs';
import { fakeRelays } from './lib/fakeRelays.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';
import { fakeWorldTime } from './worldTime.mjs';

const { check, note, problem, section } = report;
const RELAYS = 4;
const SECOND = 1000;
const MINUTE = 60 * SECOND;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  const start = performance.now();

  while (performance.now() - start < seconds * SECOND) {
    if (await test()) {
      return performance.now() - start;
    }

    await pause(50);
  }

  problem(`timed out: ${what}`);

  return null;
};

// A browser window of `who`, whose clock the test can move (see ahead).
const user = async (type, who, relays, paths) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? {
        args: [
          '--disable-features=WebRtcHideLocalIpsWithMdns',
          '--use-fake-device-for-media-stream',
          '--use-fake-ui-for-media-stream',
        ],
      }
    : {});
  const context = await newContext(browser, {
    viewport: { width: 1000, height: 800 },
    locale: 'en-US',
    serviceWorkers: 'block',
  });
  const times = await fakeWorldTime(context, () => Date.now() + relays.state.ahead);

  await relays.attach(context, who);
  await paths?.attach(context);

  const page = await context.newPage();

  page.on('pageerror', err => note(`[${who} error] ${err.message}`));
  await page.clock.install({ time: Date.now() + relays.state.ahead });

  return { browser, context, page, who, times };
};

const open = page => page.goto(APP_URL);

const createIdentity = async (page) => {
  await open(page);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Add contact' }).waitFor();
};

const status = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const { contacts, sessions } = store.getState();

  return SessionStatus[sessions.status[contacts.list[0]?.id] ?? 0];
});

const bothConnected = async ([a, b]) => await status(a.page) === 'Connected' && await status(b.page) === 'Connected';

const inApp = (page, work, value) => page.evaluate(async ({ text, value }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const id = store.getState().contacts.list[0]?.id;

  // Written in this file, run in the page.
  return (0, eval)(`(${text})`)({ store, id, value });
}, { text: work.toString(), value });

const select = (page, yes) => inApp(page, async ({ store, id, value }) => {
  const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');

  store.dispatch(selectConversation(value ? id : null));
}, yes);

const write = (page, text) => inApp(page, async ({ store, id, value }) => {
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

  store.dispatch(sendMessage(id, value));
}, text);

const has = (page, text) => inApp(page, ({ store, id, value }) => (
  (store.getState().chat.conversations[id] ?? []).some(message => message.text === value)
), text);

const showLogs = async (users) => {
  for (const { page, who } of users) {
    const log = await inApp(page, ({ store, id }) => (
      (store.getState().sessions.log[id] ?? []).join('\n')
    )).catch(() => '');

    problem(`${who}'s connection log:\n${log}`);
  }
};

// `a` invites `b`, and they connect.
const befriend = async ([a, b]) => {
  await a.page.getByRole('button', { name: 'Add contact' }).click();

  const link = await a.page.getByLabel('Invite link').inputValue({ timeout: 15_000 });

  await a.page.getByRole('button', { name: 'Close' }).click();
  await b.page.getByRole('button', { name: 'Add contact' }).click();
  await b.page.getByRole('tab', { name: 'I have an invite' }).click();
  await b.page.getByLabel('Or paste their invite link').fill(link);
  await b.page.getByRole('button', { name: 'Open invite' }).click();
  await b.page.getByRole('textbox', { name: 'Name' }).fill(a.who);
  await b.page.getByRole('button', { name: 'Add contact' }).last().click();
  await a.page.getByText('Someone used your invite').waitFor({ timeout: 30_000 });
  await a.page.getByRole('textbox', { name: 'Name' }).fill(b.who);
  await a.page.getByRole('button', { name: 'Accept' }).click();

  return waitFor('they connect after the invite', 40, () => bothConnected([a, b]));
};

// Everyone's clock goes ahead together, `step` ms at a time, with a moment in between for what isn't a timer.
const ahead = async (relays, users, ms, step = 10 * SECOND) => {
  for (let gone = 0; gone < ms; gone += step) {
    relays.state.ahead += step;
    await Promise.all(users.map(({ page }) => page.clock.fastForward(step)));
    await pause(60);
  }
};

const close = async ({ page }) => {
  await pause(500);
  await page.goto('about:blank');
};

// The requests (notes) of `who` since `mark`, each counted once, however many relays took it.
const requests = (relays, who, mark) => Math.round(relays.done(who, mark, 'note').length / RELAYS);

const waiting = async (type, name) => {
  section(`${name}: someone away`);

  const relays = fakeRelays();
  const a = await user(chromium, 'Alice', relays);
  const b = await user(type, 'Bob', relays);
  const users = [a, b];

  await createIdentity(a.page);
  await createIdentity(b.page);
  check(await befriend(users) !== null, 'they connect with an invite');

  // Bob closes the app; Alice writes to them and closes the chat.
  const away = async (text) => {
    await close(b);
    await waitFor('Alice sees them gone', 30, async () => {
      await ahead(relays, [a], 5 * SECOND, 5 * SECOND);

      return await status(a.page) !== 'Connected';
    });
    await write(a.page, text);
    await select(a.page, false);
  };

  // Bob opens the app, touching nothing: `text` arrives. How long it took (ms), or null.
  const back = async (text, seconds) => {
    await b.page.clock.setSystemTime(Date.now() + relays.state.ahead).catch(() => undefined);
    await open(b.page);
    await b.page.getByRole('button', { name: 'Add contact' }).waitFor();

    const took = await waitFor(`"${text}" arrives`, seconds, () => has(b.page, text));

    if (took === null) {
      await showLogs(users);
    }

    return took;
  };

  await away('one');
  await ahead(relays, [a], 2 * MINUTE);

  let mark = relays.mark();

  await ahead(relays, [a], 60 * MINUTE);

  const inAnHour = requests(relays, 'Alice', mark);

  check(inAnHour >= 12 && inAnHour <= 16, `tried every 4 minutes with the chat closed (${inAnHour} in an hour)`);

  let took = await back('one', 15);

  check(took !== null && took < 8 * SECOND, `it arrives at once when they open the app (${Math.round(took)} ms)`);

  // Within an attempt that is over by now, but not old.
  await away('two');
  await waitFor('Alice gives up the first try', 60, async () => {
    await ahead(relays, [a], 5 * SECOND, 5 * SECOND);

    return await status(a.page) === 'Offline';
  });
  took = await back('two', 15);
  check(took !== null && took < 8 * SECOND, `also when they open it just after a try (${Math.round(took)} ms)`);

  // No relay keeps anything.
  relays.state.keep = 0;
  await away('three');
  await ahead(relays, [a], 10 * MINUTE);
  await b.page.clock.setSystemTime(Date.now() + relays.state.ahead).catch(() => undefined);
  await open(b.page);
  await b.page.getByRole('button', { name: 'Add contact' }).waitFor();
  await pause(2 * SECOND);

  const start = relays.state.ahead;
  const arrived = await waitFor('it arrives with relays that keep nothing', 60, async () => {
    if (await has(b.page, 'three')) {
      return true;
    }

    if (relays.state.ahead - start < 5 * MINUTE) {
      await ahead(relays, users, 10 * SECOND);
    }

    return false;
  });

  check(arrived !== null, `with relays that keep nothing it arrives with the next try, `
  + `${(relays.state.ahead - start) / MINUTE} minutes later`);
  relays.state.keep = 300;

  // Only the chat open, nothing written.
  await close(b);
  await select(a.page, true);
  await waitFor('Alice sees them gone', 30, async () => {
    await ahead(relays, [a], 5 * SECOND, 5 * SECOND);

    return await status(a.page) !== 'Connected';
  });
  await ahead(relays, [a], 2 * MINUTE);
  mark = relays.mark();
  await ahead(relays, [a], 30 * MINUTE);

  const inHalf = requests(relays, 'Alice', mark);

  check(inHalf >= 6 && inHalf <= 9, `with only the chat open, a request every 4 minutes (${inHalf} in half an hour)`);
  await open(b.page);
  took = await waitFor('they connect as Bob opens the app', 15, () => bothConnected(users));
  check(took !== null && took < 8 * SECOND, `Alice sees them online at once (${Math.round(took)} ms)`);

  // The chat closed and nothing waiting: nobody is asked.
  await select(a.page, false);
  await close(b);
  await ahead(relays, [a], 5 * MINUTE);
  mark = relays.mark();
  await ahead(relays, [a], 30 * MINUTE);
  check(requests(relays, 'Alice', mark) === 0, 'nobody is asked with no chat open and nothing waiting');

  // Both wrote while the other was away, and both open the app at the same time.
  await write(a.page, 'from Alice');
  await ahead(relays, [a], 5 * SECOND, 5 * SECOND);
  await close(a);
  relays.state.ahead += 20 * MINUTE;
  await b.page.clock.setSystemTime(Date.now() + relays.state.ahead).catch(() => undefined);
  await open(b.page);
  await b.page.getByRole('button', { name: 'Add contact' }).waitFor();
  await write(b.page, 'from Bob');
  await pause(3 * SECOND);
  await close(b);
  await Promise.all(users.map(({ page }) => open(page)));
  took = await waitFor('both texts arrive', 40, async () => (
    await has(a.page, 'from Bob') && await has(b.page, 'from Alice')
  ));
  check(took !== null, `both open the app at once: both texts arrive (${Math.round(took)} ms)`);

  if (took === null) {
    await showLogs(users);
  }

  await Promise.all(users.map(({ browser }) => browser.close()));
};

const session = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const [current] = [...sessions.values()];

  window.e2eFirst ??= current;

  return { same: window.e2eFirst === current, opened: Boolean(current?.opened), rescue: current?.rescueSince ?? null };
});

const rescue = async (type, name) => {
  section(`${name}: the network path breaks`);

  const relays = fakeRelays();
  const paths = breakablePath();
  const a = await user(chromium, 'Alice', relays, paths);
  const b = await user(type, 'Bob', relays, paths);
  const users = [a, b];

  await createIdentity(a.page);
  await createIdentity(b.page);
  check(await befriend(users) !== null, 'they connect with an invite');
  await Promise.all(users.map(({ page }) => session(page)));

  // Bob's device changes its network: the path is gone, and `dead` of its relay connections.
  const change = async (text, dead) => {
    paths.breakPaths();
    relays.silence('Bob', dead);
    await write(a.page, text);

    const took = await waitFor(`"${text}" arrives over a new path`, 70, () => has(b.page, text));
    const { same } = await session(b.page);

    if (took === null || !same) {
      await showLogs(users);
    }

    return { took, same };
  };

  await write(a.page, 'before');
  await waitFor('a text arrives', 10, () => has(b.page, 'before'));

  const plain = await change('relays fine', []);

  check(
    plain.same && plain.took < 15 * SECOND,
    `with working relays the connection goes on (${Math.round(plain.took)} ms)`,
  );
  await pause(2 * SECOND);

  const dead = await change('relays dead');

  check(dead.same && dead.took < 15 * SECOND, `with dead relay connections too (${Math.round(dead.took)} ms)`);
  await Promise.all(users.map(({ browser }) => browser.close()));
  paths.close();
};

const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

const back = async (type, name) => {
  section(`${name}: coming back to the tab`);

  const relays = fakeRelays();
  const a = await user(type, 'Alice', relays);
  const { page } = a;

  await createIdentity(page);

  let versions = 0;

  page.on('request', (request) => {
    versions += request.url().includes('version.json') ? 1 : 0;
  });
  // An invite is something to listen for, so the relays stay connected.
  await page.getByRole('button', { name: 'Add contact' }).click();
  await page.getByLabel('Invite link').waitFor();
  await page.getByRole('button', { name: 'Close' }).click();
  await waitFor('the relays are connected', 10, () => relays.connected('Alice').length === RELAYS);
  await pause(SECOND);

  // Away for `ms`, then what coming back asked for.
  const away = async (ms) => {
    const mark = relays.mark();
    const times = a.times.count;
    const asked = versions;

    await setHidden(page, true);
    await ahead(relays, [a], ms, ms);
    await setHidden(page, false);
    await pause(300);
    // For the test of a connection to run out.
    await ahead(relays, [a], 2 * SECOND, SECOND);
    await pause(700);

    return {
      opened: relays.done('Alice', mark, 'open').map(entry => entry.url),
      subscribed: relays.done('Alice', mark, 'subscribe').length,
      times: a.times.count - times,
      versions: versions - asked,
    };
  };

  const quiet = await away(20 * SECOND);

  check(quiet.opened.length === 0 && quiet.subscribed === 0, 'relay connections that work are kept as they are '
  + `(${quiet.opened.length} opened, ${quiet.subscribed} subscriptions)`);
  check(quiet.times === 0, `the time isn't asked again (${quiet.times} services)`);
  check(quiet.versions === 0, `nor the app's version (${quiet.versions})`);

  const [first, second] = relays.connected('Alice');

  relays.silence('Alice', [first, second]);

  const half = await away(20 * SECOND);

  const onlyDead = half.opened.length === 2 && [first, second].every(url => half.opened.includes(url));
  const counts = `${half.opened.length} opened, ${half.subscribed} subscriptions`;

  check(onlyDead && half.subscribed === 2, `only the 2 dead ones are opened again (${counts})`);
  check(relays.connected('Alice').length === RELAYS, 'then all work');

  // One relay down for good: the others are left alone.
  const down = relays.connected('Alice')[0];

  relays.state.down.add(down);
  relays.silence('Alice', [down]);
  await away(20 * SECOND);

  const mark = relays.mark();

  await ahead(relays, [a], 3 * MINUTE, 30 * SECOND);

  const others = relays.done('Alice', mark, 'subscribe').filter(entry => entry.url !== down);

  check(others.length === 0, `one relay down: the others aren't subscribed to again (${others.length})`);
  relays.state.down.clear();

  const again = await waitFor('all relays are connected again', 10, async () => {
    await ahead(relays, [a], SECOND, SECOND);

    return relays.connected('Alice').length === RELAYS;
  });

  check(again !== null, 'and it is listened on again once it is back');

  const later = await away(11 * MINUTE);

  check(later.versions === 1, `the version is asked after more than 10 minutes (${later.versions})`);

  // The device clock jumps, as after sleep.
  const times = a.times.count;

  await setHidden(page, true);
  relays.state.ahead += 2 * 60 * MINUTE;
  await page.clock.setSystemTime(Date.now() + relays.state.ahead);
  await setHidden(page, false);
  await waitFor('the time is asked', 5, () => a.times.count > times);
  check(a.times.count > times, 'the time is asked after the device clock jumped');
  await a.browser.close();
};

// Firefox can't connect to another browser in the cloud container.
await runParts({
  'back chromium': () => back(chromium, 'chromium'),
  'back firefox': () => back(firefox, 'firefox'),
  'back webkit': () => back(webkit, 'webkit'),
  'waiting chromium': () => waiting(chromium, 'chromium with chromium'),
  'waiting webkit': () => waiting(webkit, 'chromium with webkit'),
  'rescue chromium': () => rescue(chromium, 'chromium with chromium'),
  'rescue webkit': () => rescue(webkit, 'chromium with webkit'),
});

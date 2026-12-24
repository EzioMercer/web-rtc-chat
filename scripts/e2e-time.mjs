// The world's time (see core/time) in Chromium, Firefox and WebKit, with the services that tell it answered by the
// test (see worldTime.mjs) and the device clock moved by the test. First the services: all answering with a time 3
// hours ahead of the device (the app takes it, says so in a bar under the chat list, and times its messages by it),
// one answering alone, one lying among honest ones, none answering, all too slow, and the difference saved for a page
// load where none answers. Then the device clock moved by hand: a year ahead while online (the app keeps the world's
// time), a year ahead and back while no service answers (a message written meanwhile shows its wrong day until the
// world's time comes, then goes back between its neighbours, and the day labels are only Today), the same across a
// reload, and the other side's clock a year ahead (their message takes our time when it comes). Pass a folder to get
// screenshots. It reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-time.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';
import { fakeWorldTime } from './worldTime.mjs';

const SHOTS = process.argv[2];
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const YEAR = 365 * DAY;

const { check, finish, note, problem, section } = report;

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(250);
  }

  problem(`timed out: ${what}`);

  return false;
};

// The device clock, moved by the test: Date.now() runs `e2e-shift` ms off (kept across reloads). The app reads the
// device clock only through Date.now() (lint enforces it); the stopwatch, performance.now(), isn't moved.
const DEVICE_CLOCK = `(() => {
  const real = Date.now.bind(Date);

  Date.now = () => real() + Number(sessionStorage.getItem('e2e-shift') || 0);
})();`;

const moveDeviceClock = (page, ms) => page.evaluate(shift => sessionStorage.setItem('e2e-shift', String(shift)), ms);

// `world(hostname)`: what each service says (null: it fails); `delay(hostname)`: how long it takes.
const user = async (type, name, world, delay) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  // Without the app's worker: Firefox and WebKit let a page's worker make its requests itself, past the test's
  // answers (see worldTime.mjs).
  const context = await newContext(browser, {
    viewport: { width: 1000, height: 760 },
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const services = { world, delay: delay ?? (() => 0) };

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await context.addInitScript(DEVICE_CLOCK);

  const answers = await fakeWorldTime(context, host => services.world(host), host => services.delay(host));

  return { browser, context, page, services, answers };
};

const createIdentity = async (page) => {
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

// The app's clock as it stands: the world's time known or not, the difference to the device clock, now().
const clock = page => page.evaluate(async () => {
  const { clockState } = await import('/web-rtc-chat/src/core/time/clockState.ts');
  const { now } = await import('/web-rtc-chat/src/core/time/now.ts');
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return {
    known: clockState.world !== null,
    everChecked: clockState.everChecked,
    offset: clockState.offset,
    jumpTick: clockState.jumpTick,
    now: now(),
    device: Date.now(),
    clockOff: store.getState().app.clockOff,
  };
});

const checked = page => waitFor('a time check', 15, async () => (await clock(page)).known);

// The difference to the device clock as saved for the next page load (see saveClock), or undefined.
const savedDifference = page => page.evaluate(async () => {
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');

  return kv.get('clock');
});

// A contact with the manual connection's id, its chat open (see e2e-unread).
const pretendContact = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');
  const key = await newContactKey();

  contactKeys.set('friend', key);
  store.dispatch(contactAdded({
    id: 'friend',
    name: 'Friend',
    favourite: false,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: ['s'.repeat(43)],
    sendSecret: 's'.repeat(43),
    lastConnected: null,
  }));
  store.dispatch(sessionStatusChanged({ key: 'friend', status: SessionStatus.Connected }));
  store.dispatch(selectConversation('friend'));
});

// Writes a text of ours in `key`'s chat (it waits to be sent) and gives back the message as saved in the store.
const write = (page, text, key = 'friend') => page.evaluate(async ({ t, k }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

  await store.dispatch(sendMessage(k, t));

  return store.getState().chat.conversations[k].find(m => m.text === t);
}, { t: text, k: key });

const messages = (page, key = 'friend') => page.evaluate(async (k) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().chat.conversations[k] ?? [];
}, key);

const byText = async (page, text, key) => (await messages(page, key)).find(m => m.text === text);

const dayLabels = page => page.evaluate(() => [...document.querySelectorAll('div')]
  .filter(d => d.className.includes('day') && !d.className.includes('days'))
  .map(d => d.textContent));

// The browser says it is online again: the app checks the time at once.
const online = page => page.evaluate(() => window.dispatchEvent(new Event('online')));

const shot = async (page, name) => {
  if (SHOTS) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const near = (a, b, ms) => Math.abs(a - b) <= ms;

// The services, in one browser.
const services = async (type, name) => {
  section(`${name}: the services`);

  // All three hours ahead of the device.
  const ahead = 3 * HOUR;
  const a = await user(type, name, () => Date.now() + ahead);

  // On the setup screen nothing is saved, not even the difference: only once there is an identity.
  await a.page.goto(APP_URL);
  check(await checked(a.page), 'the world\'s time is known on the setup screen');
  check(await savedDifference(a.page) === undefined, 'nothing is saved before there is an identity');
  await createIdentity(a.page);
  check(await checked(a.page), 'the world\'s time is known after the start');
  check(
    await waitFor('saved', 5, async () => near(Number(await savedDifference(a.page)), ahead, 2500)),
    'the difference is saved once the identity is',
  );

  let c = await clock(a.page);

  check(near(c.offset, ahead, 2500), `the difference to the device clock: ${Math.round(c.offset / 1000)} s`);
  check(near(c.now, Date.now() + ahead, 2500), 'now() is the world\'s time');
  check(a.answers.count >= 3, `the services were asked at once (${a.answers.count} answered)`);

  const bar = a.page.getByText('Your device\'s clock is 3 hours off.');

  check(await bar.isVisible(), 'a bar says the device clock is 3 hours off');
  check(
    await a.page.getByText('Turn on automatic date and time in its settings.', { exact: false }).isVisible(),
    'and how to fix it',
  );
  await pretendContact(a.page);

  const first = await write(a.page, 'hello');

  check(near(first.at, Date.now() + ahead, 2500) && first.unsure === undefined, 'a message takes the world\'s time');
  await shot(a.page, `bar-${name}`);
  check(
    !await a.page.getByRole('status').filter({ has: bar }).getByRole('button').count(),
    'the bar can\'t be closed: it stays until the device clock is fixed',
  );

  // The difference was saved: a reload where no service answers goes on with it.
  a.services.world = () => null;
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  await pause(4000);
  c = await clock(a.page);
  check(!c.known && c.everChecked, 'no service answers after a reload: not known now, but known before');
  check(near(c.now, Date.now() + ahead, 2500), 'the saved difference stands in');

  const unsure = await write(a.page, 'while unsure');

  check(unsure.unsure !== undefined && near(unsure.at, Date.now() + ahead, 2500), 'a message is stamped unsure');
  // The world's time saved after the unlock, or when the page was left.
  check(unsure.unsure?.low >= first.at - 30_000, 'never before the world\'s time last known');
  check(await bar.isVisible(), 'the bar shows again after a reload (the difference is still there)');

  // A service answers again: the unsure time is settled from the stopwatch.
  a.services.world = () => Date.now() + ahead;
  await online(a.page);
  check(await checked(a.page), 'back online, the world\'s time is known again');
  check(
    await waitFor('settled', 5, async () => (await byText(a.page, 'while unsure')).unsure === undefined),
    'the unsure message is settled',
  );
  check(near((await byText(a.page, 'while unsure')).at, unsure.at, 2500), 'at the time it was written');

  // The device clock fixed (set 3 hours ahead, to the world's time): the change is seen and the bar goes.
  await moveDeviceClock(a.page, ahead);
  check(await waitFor('the bar goes', 15, async () => !await bar.isVisible()), 'fixing the device clock hides the bar');
  check(near((await clock(a.page)).now, Date.now() + ahead, 2500), 'and the time stays the world\'s');
  await a.browser.close();

  // Only one answers.
  const one = await user(type, name, host => (host === 'timeapi.io' ? Date.now() + HOUR : null));

  await createIdentity(one.page);
  check(await checked(one.page), 'one service alone is enough');
  check(near((await clock(one.page)).offset, HOUR, 2500), 'and its time is taken');
  await one.browser.close();

  // A temporary identity saves nothing, not even the difference.
  const temporary = await user(type, name, () => Date.now() + HOUR);

  await temporary.page.goto(APP_URL);
  await temporary.page.getByText('Temporary', { exact: true }).click();
  await temporary.page.getByRole('button', { name: 'Create my identity' }).click();
  await temporary.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(await checked(temporary.page), 'a temporary identity knows the world\'s time');
  await pause(500);
  check(await savedDifference(temporary.page) === undefined, 'but saves nothing of it');
  await temporary.browser.close();

  // One lies (a day off) among honest ones: it is left out.
  const liar = await user(type, name, host => Date.now() + (host === 'cloudflare.com' ? DAY : 0));

  await createIdentity(liar.page);
  await checked(liar.page);
  c = await clock(liar.page);
  check(near(c.offset, 0, 2500), `one lying service is left out (difference ${Math.round(c.offset / 1000)} s)`);
  check(!await liar.page.getByText('Your device\'s clock is', { exact: false }).isVisible(), 'and no bar');
  await liar.browser.close();

  // None answers on a first visit: the device clock, not known.
  const none = await user(type, name, () => null);

  await createIdentity(none.page);
  await pause(4000);
  c = await clock(none.page);
  check(!c.known && !c.everChecked && near(c.now, Date.now(), 1000), 'no service: the device clock stands in');
  check(c.clockOff === null, 'and no bar');
  await pretendContact(none.page);
  check((await write(none.page, 'no world')).unsure !== undefined, 'a message is stamped unsure');
  await none.browser.close();

  // All too slow (over 3 s): as if none answered.
  const slow = await user(type, name, () => Date.now() + HOUR, () => 4500);

  await createIdentity(slow.page);
  await pause(4000);
  c = await clock(slow.page);
  check(!c.known && !c.everChecked, 'answers later than 3 s are dropped');
  await slow.browser.close();
};

// The device clock moved by hand, in one browser.
const deviceClock = async (type, name) => {
  section(`${name}: the device clock moved`);

  const a = await user(type, name, () => Date.now());

  await createIdentity(a.page);
  await checked(a.page);
  await pretendContact(a.page);
  await write(a.page, 'before');

  // A year ahead while online: noticed, checked again, the world's time kept.
  await moveDeviceClock(a.page, YEAR);
  check(
    await waitFor('the jump noticed', 15, async () => near((await clock(a.page)).offset, -YEAR, 5000)),
    'a year ahead while online: noticed and checked again',
  );

  let c = await clock(a.page);

  check(c.known && near(c.now, Date.now(), 2500), 'the world\'s time is kept');

  const ahead = await write(a.page, 'clock ahead, online');

  check(near(ahead.at, Date.now(), 2500) && ahead.unsure === undefined, 'a message takes the world\'s time');
  check(await a.page.getByText('Your device\'s clock is 365 days off.').isVisible(), 'the bar says 365 days');
  await shot(a.page, `bar-year-${name}`);
  await moveDeviceClock(a.page, 0);
  check(
    await waitFor('back', 15, async () => near((await clock(a.page)).offset, 0, 2500)),
    'set back: noticed',
  );
  check(
    await waitFor('bar gone', 10, async () => !await a.page.getByText('Your device\'s clock is', { exact: false })
      .isVisible()),
    'and the bar goes',
  );
  check(JSON.stringify(await dayLabels(a.page)) === '["Today"]', 'one day label: Today');

  // A year ahead and back while no service answers: the message written meanwhile shows its wrong day until then.
  a.services.world = () => null;
  await moveDeviceClock(a.page, YEAR);
  check(
    await waitFor('jump noticed offline', 15, async () => !(await clock(a.page)).known),
    'a year ahead with no service: the world\'s time isn\'t known',
  );

  const wrong = await write(a.page, 'a year ahead');

  check(wrong.unsure !== undefined && near(wrong.at, Date.now() + YEAR, 5000), 'a message takes the device clock');
  await moveDeviceClock(a.page, 0);

  const jumped = (await clock(a.page)).jumpTick;

  await waitFor('set back noticed', 15, async () => (await clock(a.page)).jumpTick !== jumped);

  const right = await write(a.page, 'set back');

  check(right.unsure?.at !== undefined && near(right.unsure.at, Date.now(), 2500), 'the next keeps its own time');
  check(right.at >= wrong.at, 'but shows none before the one above it, until the world\'s time comes');

  let labels = await dayLabels(a.page);

  check(labels.length === 2 && labels[0] === 'Today', `meanwhile the wrong day shows (${labels.join(', ')})`);
  await shot(a.page, `offline-year-${name}`);

  a.services.world = () => Date.now();
  await online(a.page);
  await checked(a.page);
  check(
    await waitFor('settled', 5, async () => !(await messages(a.page)).some(m => m.unsure)),
    'once the world\'s time comes, both are settled',
  );

  const list = await messages(a.page);

  const at = text => list.find(m => m.text === text).at;

  check(
    at('a year ahead') >= at('clock ahead, online') && at('a year ahead') <= at('set back'),
    'the one a year ahead goes back between its neighbours',
  );
  check(near(at('set back'), right.unsure.at, 2500), 'the next keeps the time it was written');
  check(list.every((m, i) => i === 0 || m.at >= list[i - 1].at), 'the chat\'s times only go forward');
  labels = await dayLabels(a.page);
  check(JSON.stringify(labels) === '["Today"]', `the day labels: ${labels.join(', ')}`);
  await shot(a.page, `settled-${name}`);

  // The same across a reload: a year ahead with no service, a message, a reload, the clock set back, a message.
  a.services.world = () => null;
  await moveDeviceClock(a.page, YEAR);
  await waitFor('jump noticed', 15, async () => !(await clock(a.page)).known);
  await write(a.page, 'before reload');
  await a.page.evaluate(async () => {
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

    await historySaver.flush();
  });
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  await pause(1000);
  check((await byText(a.page, 'before reload'))?.unsure !== undefined, 'after a reload it is still unsure');
  await moveDeviceClock(a.page, 0);
  await pause(6500);
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');

    store.dispatch(selectConversation('friend'));
  });
  await write(a.page, 'after reload');
  a.services.world = () => Date.now();
  await online(a.page);
  await checked(a.page);
  check(
    await waitFor('settled', 5, async () => !(await messages(a.page)).some(m => m.unsure)),
    'once the world\'s time comes, both are settled',
  );

  const again = await messages(a.page);

  const atAgain = text => again.find(m => m.text === text).at;

  check(
    atAgain('before reload') >= atAgain('set back') && atAgain('before reload') <= atAgain('after reload'),
    'the one from before the reload goes back between its neighbours',
  );
  check(near(atAgain('after reload'), Date.now(), 15_000), 'the one after the reload has its own time');
  check(again.every((m, i) => i === 0 || m.at >= again[i - 1].at), 'the chat\'s times only go forward');
  labels = await dayLabels(a.page);
  check(JSON.stringify(labels) === '["Today"]', `the day labels: ${labels.join(', ')}`);
  await a.browser.close();
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  for (const page of [a, b]) {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Connections', exact: true }).click();
    await page.getByRole('button', { name: 'Connect manually' }).click();
  }

  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
};

// The other side's clock a year ahead, with no service to correct it: it can't touch our chat.
const theirClock = async (typeB, nameB) => {
  section(`Chromium and ${nameB}: their clock a year ahead`);

  const a = await user(chromium, 'A', () => Date.now());
  const b = await user(typeB, nameB, () => null);

  await createIdentity(a.page);
  await b.page.goto(APP_URL);
  await moveDeviceClock(b.page, YEAR);
  await b.page.reload();
  await createIdentity(b.page);
  await checked(a.page);
  await connect(a.page, b.page);

  const sent = await write(b.page, 'from a year ahead', 'manual');

  check(near(sent.at, Date.now() + YEAR, 5000), 'on their side it shows their wrong clock');
  check(
    await waitFor('A gets it', 15, async () => Boolean(await byText(a.page, 'from a year ahead', 'manual'))),
    'A gets it',
  );

  const got = await byText(a.page, 'from a year ahead', 'manual');

  check(near(got.at, Date.now(), 5000), 'here it takes our time, when it came');

  const labels = await dayLabels(a.page);

  check(labels.at(-1) === 'Today' && labels.length === 1, `our day labels: ${labels.join(', ')}`);
  await shot(a.page, `their-clock-${nameB}`);
  await a.browser.close();
  await b.browser.close();
};

for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
  try {
    await services(type, name);
  } catch (err) {
    report.fail(`${name} services: ${err.message}`);
  }
}

for (const [type, name] of [[chromium, 'Chromium'], [webkit, 'WebKit']]) {
  try {
    await deviceClock(type, name);
  } catch (err) {
    report.fail(`${name} device clock: ${err.message}`);
  }
}

// Firefox can't connect to another browser in the cloud container.
for (const [type, name] of [[chromium, 'Chromium'], [webkit, 'WebKit']]) {
  try {
    await theirClock(type, name);
  } catch (err) {
    report.fail(`${name} their clock: ${err.message}`);
  }
}

finish();

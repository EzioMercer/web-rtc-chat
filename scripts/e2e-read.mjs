// Read marks (see Seen): two browsers connected by hand-copied codes (the manual connection stands in for a contact, as
// in e2e-unread, so the chat is saved). Ours shows ✓✓ "Delivered" while their chat is closed or their tab hidden, and
// turns "Read" (green) once it has been on their screen: their chat opened, their tab shown again. Messages below
// their screen stay unread there and "Delivered" here until scrolled to; one that comes while they read older ones
// brings the list to it. Mark as read tells too; one read while nothing could be told goes when the connection opens
// (a blocked contact is told nothing). With "Tell contacts when I read their messages" off in Settings, what is read is
// never told, also not once it is on again or after a reload, while theirs still shows. The marks are kept after a
// reload on both sides, and a backup keeps them and the setting. Chromium with Chromium, then
// Chromium with WebKit (Firefox can't connect to another browser in the cloud container). Then the marks drawn on a
// computer, an iPhone, an Android phone and in Arabic, with screenshots if a folder is given. It reaches into the
// app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-read.mjs [folder]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const KEY = 'manual';
const SHOTS = process.argv[2] ?? null;

const { check, finish, note, problem, section } = report;

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  problem(`timed out: ${what}`);

  return false;
};

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const shot = async (page, name, locator) => {
  if (SHOTS) {
    await pause(300);
    await (locator ?? page).screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// `device`: a viewport, or one of Playwright's phones. `locale`: the device's language.
const user = async (type, name, device = { width: 1000, height: 800 }, locale = 'en-US') => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, {
    ...(device.width ? { viewport: device, deviceScaleFactor: 2 } : device),
    locale,
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(URL);

  return { browser, context, page };
};

const createIdentity = async (page, arabic = false) => {
  await page.getByText(arabic ? 'بلا حماية' : 'No protection', { exact: true }).click();
  await page.getByRole('button', { name: arabic ? 'إنشاء هويتي' : 'Create my identity' }).click();
  await page.getByRole('button', { name: arabic ? 'الإعدادات' : 'Settings' }).waitFor();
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

// A contact with the manual connection's id, so its chat is saved and listed like a contact's. Shown as connected,
// so opening it doesn't try to connect through relays (which would replace the manual connection).
const pretendContact = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('manual', key);
  store.dispatch(contactAdded({
    id: 'manual',
    name: 'Peer',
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
  store.dispatch(sessionStatusChanged({ key: 'manual', status: SessionStatus.Connected }));
});

const dispatchIn = (page, module, name, payload) => page.evaluate(async ({ m, n, p }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const actions = await import(`/web-rtc-chat/src/${m}`);

  store.dispatch(actions[n](...p));
}, { m: module, n: name, p: payload });

const chatAction = (page, name, payload) => dispatchIn(page, 'store/chat/chatSlice.ts', name, [payload]);

const select = (page, key) => dispatchIn(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', [key]);

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { unreadCount } = await import('/web-rtc-chat/src/store/chat/unreadCount.ts');
  const { chat } = store.getState();

  return {
    messages: chat.conversations.manual ?? [],
    unread: chat.unread.manual,
    count: unreadCount(chat.conversations.manual, chat.unread.manual?.from),
    telling: chat.telling.manual ?? [],
    tellSeen: store.getState().settings.tellSeen,
  };
});

// A message by its text, or by its first line.
const byText = async (page, text) => (await state(page)).messages
  .find(m => m.text === text || m.text?.startsWith(`${text}\n`));

const sendText = (page, text) => dispatchIn(page, 'store/thunks/chat/sendMessage.ts', 'sendMessage', [KEY, text]);

// The mark in the corner of one of our bubbles (by its id): its label and its colour.
const mark = (page, id) => page.locator(`[data-id="${id}"] span[aria-label]`).last()
  .evaluate(el => ({ label: el.getAttribute('aria-label'), colour: getComputedStyle(el).color }));

// The same for one of our texts, by its text or first line.
const markOf = async (page, text) => (await mark(page, (await byText(page, text))?.id))?.label;

const markColour = async (page, text) => (await mark(page, (await byText(page, text))?.id))?.colour;

// A sends `text` and B has it.
const toB = async (a, b, text) => {
  await sendText(a.page, text);
  check(await waitFor(`B gets ${text}`, 10, async () => Boolean(await byText(b.page, text))), `B gets "${text}"`);
};

// The tab hidden or shown, as the browser tells the page.
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

// Scrolls the chat's list to its top or end.
const scrollTo = (page, where) => page.locator('[data-id]').first().evaluate((bubble, w) => {
  let list = bubble.parentElement;

  while (list && list.scrollHeight <= list.clientHeight) {
    list = list.parentElement;
  }

  list.scrollTop = w === 'end' ? list.scrollHeight : 0;
}, where);

const row = page => page.locator('nav[aria-label="Contacts"] button[aria-label^="Peer"]');

const TELL = 'Tell contacts when I read their messages';

// Sets that box in Settings, Privacy, and leaves the window open.
const setTelling = async (page, on) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Privacy', exact: true }).click();
  await page.getByText(TELL, { exact: true }).click();
  check(await page.getByRole('checkbox', { name: TELL }).isChecked() === on, `the box is ${on ? 'on' : 'off'}`);
};

const closeSettings = page => page.getByRole('button', { name: 'Close', exact: true }).click();

const flush = page => page.evaluate(async () => {
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  await historySaver.flush();
});

const reload = async (page) => {
  await flush(page);
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await waitFor('the chat loaded', 10, async () => (await state(page)).messages.length > 0);
};

// The app's green for "read" (see DeliveryMark): --mine-text-ok, the same in every theme.
const GREEN = 'rgb(158, 232, 188)';

const pair = async (typeB, nameB) => {
  section(`Chromium with ${nameB}`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, 'B');

  try {
    await createIdentity(a.page);
    await createIdentity(b.page);
    await connect(a.page, b.page);
    await pretendContact(a.page);
    await pretendContact(b.page);
    await select(a.page, KEY);
    await select(b.page, null);

    // Their chat closed: delivered, not read.
    await toB(a, b, 'one');
    check(await waitFor('✓✓', 5, async () => await markOf(a.page, 'one') === 'Delivered'), 'delivered: ✓✓');
    await pause(1000);
    check(await markOf(a.page, 'one') === 'Delivered', 'not read while their chat is closed');
    check((await state(b.page)).count === 1, 'unread on their side');

    // They open it: read, in green.
    await row(b.page).click();
    check(await waitFor('read', 5, async () => await markOf(a.page, 'one') === 'Read'), 'read once they open the chat');
    check(await markColour(a.page, 'one') === GREEN, 'drawn green');
    check((await byText(a.page, 'one')).seen === true, 'the message itself is marked');
    check(
      await waitFor('confirmed', 5, async () => !(await state(b.page)).telling.length),
      'and nothing is left to tell once it is confirmed',
    );

    // Their tab hidden: delivered; shown again: read.
    await setHidden(b.page, true);
    await toB(a, b, 'two');
    await pause(1000);
    check(await markOf(a.page, 'two') === 'Delivered', 'not read while their tab is hidden');
    check(await markOf(a.page, 'one') === 'Read', 'the one before stays read');
    await setHidden(b.page, false);
    check(
      await waitFor('read', 5, async () => await markOf(a.page, 'two') === 'Read'),
      'read once their tab is shown again',
    );

    // Many tall messages while their chat is closed: opening it starts at the first unread one, and only what is on
    // screen is read; the rest once scrolled to.
    await select(b.page, null);

    for (let i = 1; i <= 25; i += 1) {
      await sendText(a.page, `long ${i}\nline two\nline three\nline four\nline five`);
    }

    await waitFor('B has them', 15, async () => Boolean(await byText(b.page, 'long 25')));
    await waitFor('all delivered', 10, async () => await markOf(a.page, 'long 25') === 'Delivered');
    await row(b.page).click();
    await b.page.getByText('Unread messages').waitFor({ timeout: 5000 });
    await pause(1500);

    const after = await state(b.page);
    const marks = [];

    for (let i = 1; i <= 25; i += 1) {
      marks.push(await markOf(a.page, `long ${i}`));
    }

    const read = marks.filter(mark => mark === 'Read').length;

    check(after.count > 0 && after.count < 25, `only what is on their screen is read (${25 - after.count} of 25)`);
    check(
      read === 25 - after.count && marks.slice(0, read).every(mark => mark === 'Read'),
      `and only those show read here, in order (${read})`,
    );
    await shot(b.page, `pair-${nameB}-1-their-screen`);
    await shot(a.page, `pair-${nameB}-2-our-marks`);
    await scrollTo(b.page, 'end');
    check(
      await waitFor('all read', 5, async () => await markOf(a.page, 'long 25') === 'Read'),
      'the rest once they scroll to them',
    );
    check((await state(b.page)).count === 0, 'nothing unread there');

    // A message that comes while they read older ones brings their list to it: read.
    await scrollTo(b.page, 'top');
    await pause(500);
    await toB(a, b, 'while scrolled up');
    check(
      await waitFor('read', 5, async () => await markOf(a.page, 'while scrolled up') === 'Read'),
      'one that comes while they read older ones is brought into view and read',
    );

    // Mark as read from the menu tells too.
    await select(b.page, null);
    await toB(a, b, 'three');
    await pause(500);
    check(await markOf(a.page, 'three') === 'Delivered', 'delivered while their chat is closed');
    await b.page.getByRole('button', { name: 'Options for Peer' }).click();
    await b.page.getByRole('menuitem', { name: 'Mark as read', exact: true }).click();
    check(await waitFor('read', 5, async () => await markOf(a.page, 'three') === 'Read'), 'Mark as read tells them');

    // Read while nothing can be told (a blocked contact is told nothing): told when the connection opens next.
    await toB(a, b, 'four');
    await dispatchIn(b.page, 'store/contacts/contactsSlice.ts', 'blockedSet', [{ id: KEY, blocked: true }]);
    await b.page.getByRole('button', { name: 'Options for Peer' }).click();
    await b.page.getByRole('menuitem', { name: 'Mark as read', exact: true }).click();
    await pause(1000);
    check(await markOf(a.page, 'four') === 'Delivered', 'a blocked contact is told nothing');
    await dispatchIn(b.page, 'store/contacts/contactsSlice.ts', 'blockedSet', [{ id: KEY, blocked: false }]);
    await dispatchIn(b.page, 'store/thunks/chat/sendPending.ts', 'sendPending', [KEY]);
    check(
      await waitFor('read', 5, async () => await markOf(a.page, 'four') === 'Read'),
      'what was read meanwhile is told when the connection opens',
    );

    // Turned off in Settings: read there, never told.
    await setTelling(b.page, false);
    await shot(b.page, `pair-${nameB}-3-privacy`);
    await closeSettings(b.page);
    await toB(a, b, 'five');
    await row(b.page).click();
    check(await waitFor('seen', 5, async () => (await state(b.page)).count === 0), 'off: read on their side');
    await pause(1000);
    check(await markOf(a.page, 'five') === 'Delivered', 'but not told');
    check(await markOf(a.page, 'four') === 'Read', 'what was told before stays read');

    // We still see what the other side tells us.
    await sendText(b.page, 'from B');
    await waitFor('A gets it', 10, async () => Boolean(await byText(a.page, 'from B')));
    check(
      await waitFor('read', 5, async () => await markOf(b.page, 'from B') === 'Read'),
      'and they still see when we read theirs',
    );

    // On again: only what is read from now on.
    await setTelling(b.page, true);
    await closeSettings(b.page);
    await toB(a, b, 'six');
    check(await waitFor('read', 5, async () => await markOf(a.page, 'six') === 'Read'), 'on again: read is told');
    await dispatchIn(b.page, 'store/thunks/chat/sendPending.ts', 'sendPending', [KEY]);
    await pause(1000);
    check(await markOf(a.page, 'five') === 'Delivered', 'but never what was read while it was off');

    // After a reload, on both sides.
    await reload(a.page);
    // The manual connection is gone: its pane shows the chat once it says it is connected.
    await dispatchIn(a.page, 'store/manual/manualSlice.ts', 'connected', [[]]);
    await select(a.page, KEY);
    await a.page.locator(`[data-id="${(await byText(a.page, 'four')).id}"]`).waitFor();
    check(await markOf(a.page, 'four') === 'Read' && await markOf(a.page, 'six') === 'Read', 'kept after a reload');
    check(await markOf(a.page, 'five') === 'Delivered', 'and the one not told is still only delivered');

    // The setting, and what is still to be told, are kept there.
    await dispatchIn(b.page, 'store/chat/chatSlice.ts', 'peerTextReceived', [{ key: KEY, id: 'p.late', text: 'late' }]);
    await dispatchIn(b.page, 'store/chat/chatSlice.ts', 'unreadArrived', [{ key: KEY, id: 'p.late' }]);
    await dispatchIn(b.page, 'store/chat/chatSlice.ts', 'messagesSeen', [{ key: KEY, id: 'p.late', tell: true }]);
    await reload(b.page);
    check((await state(b.page)).telling.join() === 'p.late', 'what is still to be told is kept after a reload');
    await setTelling(b.page, false);
    check((await state(b.page)).telling.length === 0, 'turning it off drops it');
    await reload(b.page);

    const off = await state(b.page);

    check(!off.tellSeen && !off.telling.length, 'both kept after a reload');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The marks on a phone or computer, one browser: ours confirmed by hand, then seen up to the second one.
const drawn = async (label, engine, device, locale = 'en-US') => {
  section(`Drawn: ${label}`);

  const a = await user(engine, label, device, locale);
  const arabic = locale.startsWith('ar');

  try {
    await createIdentity(a.page, arabic);
    await pretendContact(a.page);

    const texts = arabic
      ? ['هل وصلت؟', 'أنا عند الباب', 'نعم، أنا قادم', 'سأتأخر خمس دقائق', 'هل أحضر شيئًا؟', 'الخبز من فضلك']
      : [
          'Are you there yet?',
          'I am at the door',
          'Yes, coming down',
          'Five minutes late, sorry',
          'Shall I bring anything?',
          'Bread, please',
        ];

    const ours = async (id, text) => {
      await chatAction(a.page, 'messageQueued', { key: KEY, id, text });
      await chatAction(a.page, 'changesDelivered', {
        key: KEY,
        signals: [{ t: 0, id }],
      });
    };

    await chatAction(a.page, 'peerTextReceived', { key: KEY, id: 'p.one', text: texts[0] });
    await ours('two', texts[1]);
    await chatAction(a.page, 'peerTextReceived', { key: KEY, id: 'p.three', text: texts[2] });
    await ours('four', texts[3]);
    await ours('five', texts[4]);
    await chatAction(a.page, 'messageQueued', { key: KEY, id: 'six', text: texts[5] });
    await chatAction(a.page, 'messagesSent', { key: KEY, ids: ['six'] });
    await chatAction(a.page, 'peerSaw', { key: KEY, ids: ['two', 'four'] });
    await dispatchIn(a.page, 'store/manual/manualSlice.ts', 'connected', [[]]);
    await select(a.page, KEY);
    await a.page.locator('[data-id="six"]').waitFor();

    const [two, four, five] = [await mark(a.page, 'two'), await mark(a.page, 'four'), await mark(a.page, 'five')];
    const words = arabic ? ['تمت القراءة', 'تم التسليم'] : ['Read', 'Delivered'];

    check(two.colour === GREEN && four.colour === GREEN, 'the ones they saw are green');
    check(five.colour !== GREEN, 'the one after it isn\'t');
    check(
      four.label === words[0] && five.label === words[1],
      `in the app's language (${four.label}, ${five.label})`,
    );
    check(
      !await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
      'nothing wider than the screen',
    );
    await shot(a.page, `drawn-${label}`);
  } finally {
    await a.browser.close();
  }
};

// A backup made with telling off, restored on the setup screen of another browser: off there too, with the marks.
const backup = async () => {
  section('Backup');

  const a = await user(chromium, 'A');
  const b = await user(chromium, 'B');

  try {
    await createIdentity(a.page);
    await pretendContact(a.page);

    for (const id of ['one', 'two']) {
      await chatAction(a.page, 'messageQueued', { key: KEY, id, text: id });
      await chatAction(a.page, 'changesDelivered', { key: KEY, signals: [{ t: 0, id }] });
    }

    await chatAction(a.page, 'peerSaw', { key: KEY, ids: ['one'] });
    await setTelling(a.page, false);
    await a.page.getByRole('button', { name: 'Back', exact: true }).click();
    await a.page.getByRole('button', { name: 'Chats and backup' }).click();
    await a.page.getByRole('button', { name: 'Back up' }).click();
    await a.page.getByRole('radio', { name: 'Text only' }).click();
    await a.page.getByLabel('Backup password').fill('read password');
    await a.page.getByLabel('Repeat the password').fill('read password');
    await a.page.waitForFunction(() => ![...document.querySelectorAll('button')]
      .find(button => button.textContent === 'Make backup')?.disabled);

    const [download] = await Promise.all([
      a.page.waitForEvent('download', { timeout: 60000 }),
      a.page.getByRole('button', { name: 'Make backup' }).click(),
    ]);
    const path = join(mkdtempSync(join(tmpdir(), 'read-')), 'read.p2pchat');

    await download.saveAs(path);
    await b.page.getByRole('button', { name: 'Restore from a backup file' }).click();

    const restore = b.page.getByRole('dialog', { name: 'Restore a backup' });

    await restore.locator('input[type=file]').setInputFiles(path);
    await restore.getByLabel('Backup password').fill('read password');
    await restore.getByRole('button', { name: 'Open' }).click();
    await restore.getByRole('checkbox').first().waitFor({ timeout: 30000 });
    await restore.getByText('No protection', { exact: true }).click();
    await restore.getByRole('button', { name: 'Restore', exact: true }).click();
    await restore.getByRole('button', { name: 'Done' }).waitFor({ timeout: 60000 });
    await waitFor('restored', 10, async () => (await state(b.page)).messages.length === 2);
    check((await byText(b.page, 'one')).seen === true && !(await byText(b.page, 'two')).seen, 'the marks come back');
    check(!(await state(b.page)).tellSeen, 'telling is off there too');
    await reload(b.page);
    check(!(await state(b.page)).tellSeen, 'also after a reload');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

await pair(chromium, 'Chromium');
await pair(webkit, 'WebKit');
await backup();
await drawn('computer', chromium, { width: 1000, height: 700 });
await drawn('iphone', webkit, devices['iPhone 13']);
await drawn('android', chromium, devices['Pixel 7']);
await drawn('arabic', chromium, devices['Pixel 7'], 'ar');
finish();

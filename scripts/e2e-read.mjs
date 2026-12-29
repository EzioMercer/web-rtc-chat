// Read marks (see Seen): two browsers connected by hand-copied codes (the manual connection stands in for a contact, as
// in e2e-unread, so the chat is saved). Ours shows ✓✓ "Delivered" while their chat is closed or their tab hidden, and
// turns "Read" (green) once it has been on their screen: their chat opened, their tab shown again. Messages below
// their screen stay unread there and "Delivered" here until scrolled to; one that comes while they read older ones
// brings the list to it. Mark as read tells too; one read while nothing could be told goes when the connection opens
// (a blocked contact is told nothing). With Read marks set to Nobody in Settings, Privacy, or to all but them, what
// is read is never told, also not once it is set back or after a reload, while theirs still shows; set to nobody but
// them, it is told. The marks are kept after a reload on both sides, and a backup keeps them and the setting. Chromium
// with Chromium, then Chromium with WebKit (Firefox can't connect to another browser in the cloud container). Then the
// marks drawn on a computer, an iPhone, an Android phone and in Arabic, with screenshots if a folder is given.
//   npm run e2e -- read [--shots=folder]
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright';
import { pause } from './lib/pause.mjs';
import { choosePrivacy } from './lib/choosePrivacy.mjs';
import { connect } from './lib/connect.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { SHOTS } from './lib/shots.mjs';
import { openApp } from './lib/openApp.mjs';
import { addContact } from './lib/addContact.mjs';
import { showConnected } from './lib/showConnected.mjs';
import { setHidden } from './lib/setHidden.mjs';
import { sendText } from './lib/sendText.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { runParts } from './lib/runParts.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { report } from './report.mjs';

const KEY = 'manual';

const { check, section } = report;

const shot = async (page, name, locator) => {
  if (SHOTS) {
    await pause(300);
    await (locator ?? page).screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// `device`: a viewport, or one of Playwright's phones. `locale`: the device's language.
const user = (type, name, device = { width: 1000, height: 800 }, locale = 'en-US') => openApp(type, name, {
  device: device.width ? { viewport: device, deviceScaleFactor: 2 } : device,
  locale,
});

// A contact with the manual connection's id, so its chat is saved and listed like a contact's.
const pretendContact = async (page) => {
  await addContact(page, { id: 'manual', name: 'Peer' });
  await showConnected(page, 'manual');
};

const chatAction = (page, name, payload) => dispatch(page, 'store/chat/chatSlice.ts', name, payload);

const select = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { unreadCount } = await import('/web-rtc-chat/src/store/chat/unreadCount.ts');
  const { chat } = store.getState();

  return {
    messages: chat.manual?.messages ?? [],
    unread: chat.manual?.unread,
    count: chat.manual ? unreadCount(chat.manual) : 0,
    telling: chat.manual?.telling ?? [],
    tellSeen: store.getState().settings.tellSeen,
  };
});

// A message by its text, or by its first line.
const byText = async (page, text) => (await state(page)).messages
  .find(m => m.text === text || m.text?.startsWith(`${text}\n`));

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

// Scrolls the chat's list to its top or end.
const scrollTo = (page, where) => page.locator('[data-id]').first().evaluate((bubble, w) => {
  let list = bubble.parentElement;

  while (list && list.scrollHeight <= list.clientHeight) {
    list = list.parentElement;
  }

  list.scrollTop = w === 'end' ? list.scrollHeight : 0;
}, where);

const row = page => page.locator('nav[aria-label="Contacts"] button[aria-label^="Peer"]');

// Chooses who sees that we read their messages, and leaves the Privacy window open.
const setTelling = async (page, on, except = null) => {
  const who = on ? 'My contacts' : 'Nobody';
  const { now } = await choosePrivacy(page, 'Read marks', who, except);

  check(now === (except?.length ? `${who}, except ${except.length}` : who), `its row says so (${now})`);
};

const closeSettings = page => page.getByRole('button', { name: 'Close', exact: true }).click();

const reload = async (page) => {
  await saveHistory(page);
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
    await pause(600);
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
    await pause(600);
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
    await dispatch(b.page, 'store/contacts/contactsSlice.ts', 'blockedSet', { id: KEY, blocked: true });
    await b.page.getByRole('button', { name: 'Options for Peer' }).click();
    await b.page.getByRole('menuitem', { name: 'Mark as read', exact: true }).click();
    await pause(600);
    check(await markOf(a.page, 'four') === 'Delivered', 'a blocked contact is told nothing');
    await dispatch(b.page, 'store/contacts/contactsSlice.ts', 'blockedSet', { id: KEY, blocked: false });
    await dispatch(b.page, 'store/thunks/chat/sendPending.ts', 'sendPending', KEY);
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
    await pause(600);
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
    await dispatch(b.page, 'store/thunks/chat/sendPending.ts', 'sendPending', KEY);
    await pause(600);
    check(await markOf(a.page, 'five') === 'Delivered', 'but never what was read while it was off');

    // All but them: read there, never told. Then nobody but them.
    await setTelling(b.page, true, ['Peer']);
    await closeSettings(b.page);
    await toB(a, b, 'seven');
    check(await waitFor('seen', 5, async () => (await state(b.page)).count === 0), 'all but us: read on their side');
    await pause(600);
    check(await markOf(a.page, 'seven') === 'Delivered', 'but we aren\'t told');
    await setTelling(b.page, false, ['Peer']);
    await closeSettings(b.page);
    await toB(a, b, 'eight');
    check(await waitFor('read', 5, async () => await markOf(a.page, 'eight') === 'Read'), 'nobody but us: we are told');
    await setTelling(b.page, false, []);
    await closeSettings(b.page);
    await setTelling(b.page, true, []);
    await closeSettings(b.page);

    // After a reload, on both sides.
    await reload(a.page);
    // The manual connection is gone: its pane shows the chat once it says it is connected.
    await dispatch(a.page, 'store/manual/manualSlice.ts', 'connected', []);
    await select(a.page, KEY);
    await a.page.locator(`[data-id="${(await byText(a.page, 'four')).id}"]`).waitFor();
    check(await markOf(a.page, 'four') === 'Read' && await markOf(a.page, 'six') === 'Read', 'kept after a reload');
    check(await markOf(a.page, 'five') === 'Delivered', 'and the one not told is still only delivered');

    // The setting, and what is still to be told, are kept there.
    await dispatch(b.page, 'store/chat/chatSlice.ts', 'peerTextReceived', { key: KEY, id: 'p.late', text: 'late' });
    await dispatch(b.page, 'store/chat/chatSlice.ts', 'unreadArrived', { key: KEY, id: 'p.late' });
    await dispatch(b.page, 'store/chat/chatSlice.ts', 'messagesSeen', { key: KEY, id: 'p.late', tell: true });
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
    await createIdentity(a.page, { arabic });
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
    await dispatch(a.page, 'store/manual/manualSlice.ts', 'connected', []);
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
    const path = join(tempDir('read'), 'read.p2pchat');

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

await runParts({
  'pair chromium': () => pair(chromium, 'Chromium'),
  'pair webkit': () => pair(webkit, 'WebKit'),
  'backup': backup,
  'drawn computer': () => drawn('computer', chromium, { width: 1000, height: 700 }),
  'drawn iphone': () => drawn('iphone', webkit, devices['iPhone 13']),
  'drawn android': () => drawn('android', chromium, devices['Pixel 7']),
  'drawn arabic': () => drawn('arabic', chromium, devices['Pixel 7'], 'ar'),
});

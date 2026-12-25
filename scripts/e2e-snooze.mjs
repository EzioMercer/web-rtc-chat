// Snoozing a chat, in one page in Chromium, Firefox and WebKit: Snooze in a chat's menu asks for how long, each choice
// doing it at once; the row then says until when (a time, with its day unless it is today) with a bell crossed out and
// its count in grey, still counting; X snoozes nothing; End snooze in the menu; several selected chats, only those not
// snoozed yet; one that ends by itself while it is looked at, the Archived row's count grey only while every unread
// chat in it is snoozed; kept after a reload and by a new invite from them; by keyboard alone. Then on phones, also in
// Arabic: the window fits.
//   npm run e2e -- snooze [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { pause } from './lib/pause.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { SHOTS } from './lib/shots.mjs';
import { shot } from './lib/shot.mjs';
import { newUser } from './lib/newUser.mjs';
import { addContact } from './lib/addContact.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { run } from './lib/run.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const HOUR_MS = 60 * 60_000;
const NO_END = 8.64e15;

const { check, section } = report;

const user = (type, name, device = { viewport: { width: 1000, height: 700 } }) => newUser(type, name, {
  locale: 'en-GB',
  ...device,
  // Sharp screenshots for people to look at.
  ...(SHOTS && !device.isMobile ? { deviceScaleFactor: 2 } : {}),
});

// Texts from a contact, unread.
const receive = (page, key, ...ids) => run(page, `
  a.ids.forEach((id) => {
    store.dispatch(chat.peerTextReceived({ key: a.key, id, text: id }));
    store.dispatch(chat.unreadArrived({ key: a.key, id }));
  });
`, { key, ids });

const until = (page, id) => run(page, 'return store.getState().contacts.list.find(c => c.id === a).snoozedUntil;', id);

const snooze = (page, id, end) => dispatch(page, 'store/contacts/contactsSlice.ts', 'snoozedSet', { id, until: end });

const time = page => page.evaluate(async () => (await import('/web-rtc-chat/src/core/time/now.ts')).now());

// How the app writes a moment's time.
const written = (page, at) => page.evaluate(ms => new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  minute: '2-digit',
}).format(ms), at);

const row = (page, label) => page.locator(`nav [aria-label="${label}"]`);

// What a screen reader adds after the row's name.
const described = (page, label) => row(page, label).evaluate(element => (element.getAttribute('aria-describedby') ?? '')
  .split(' ').filter(Boolean).map(id => document.getElementById(id)?.textContent).join(', '));

const bell = (page, label) => row(page, label).locator('[title^="Snoozed"]');

// Whether a row's count is in the grey of a snoozed chat, and what it counts.
const badge = (page, label) => row(page, label).evaluate((element) => {
  const span = [...element.querySelectorAll('span')].find(s => s.className.includes('badge'));
  const probe = document.createElement('i');

  probe.style.background = 'var(--fill-quiet)';
  element.append(probe);

  const quiet = getComputedStyle(probe).backgroundColor;

  probe.remove();

  return { text: span?.textContent, quiet: span && getComputedStyle(span).backgroundColor === quiet };
});

const menuItem = async (page, contact, item) => {
  await page.getByRole('button', { name: `Options for ${contact}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const question = page => page.locator('dialog[open]');

const answer = (page, name) => question(page).getByRole('button', { name, exact: true }).click();

const flow = async (type, name) => {
  section(`Snoozing: ${name}`);

  const { browser, page } = await user(type, name);

  await addContact(page, { id: 'ali', name: 'Ali', verified: false });
  await addContact(page, { id: 'bea', name: 'Bea', verified: false });
  await receive(page, 'ali', 'one', 'two');
  await receive(page, 'bea', 'three');
  await row(page, 'Ali, 2 unread').waitFor();
  check(!(await badge(page, 'Ali, 2 unread')).quiet, 'a chat\'s count is in the app\'s colour');

  // One chat, for an hour.
  await menuItem(page, 'Ali', 'Snooze');
  check(await question(page).getByText('Snooze the chat with Ali?').count() === 1, 'Snooze asks, naming the chat');
  check(
    (await question(page).locator('button').allTextContents()).filter(Boolean).join()
    === '1 hour,8 hours,1 week,Until I end it',
    'for how long',
  );
  await shot(page, `${name}-1-window`);
  await page.keyboard.press('Escape');
  check(await until(page, 'ali') === undefined && await question(page).count() === 0, 'Escape snoozes nothing');
  await menuItem(page, 'Ali', 'Snooze');

  const before = await time(page);

  await answer(page, '1 hour');

  const end = await until(page, 'ali');

  check(end >= Math.floor(before) + HOUR_MS && end < before + HOUR_MS + 5000, 'an hour from now');
  check(await question(page).count() === 0, 'the window closes');
  check(await bell(page, 'Ali, 2 unread').count() === 1, 'the row has a bell crossed out');
  check(
    (await described(page, 'Ali, 2 unread')).endsWith(await written(page, end)),
    `and says until when: ${await described(page, 'Ali, 2 unread')}`,
  );

  const grey = await badge(page, 'Ali, 2 unread');

  check(grey.quiet && grey.text === '2', 'its count is grey');
  await receive(page, 'ali', 'four');
  await row(page, 'Ali, 3 unread').waitFor();
  check(true, 'and goes on counting');
  check(!(await badge(page, 'Bea, 1 unread')).quiet, 'the other chats\' stay as they were');
  await shot(page, `${name}-2-snoozed`);

  // Longer than today: with its day.
  await snooze(page, 'bea', before + 7 * 24 * HOUR_MS);
  check(
    /^Snoozed until \d+ [A-Z][a-z]+ \d+:\d\d$/.test(await described(page, 'Bea, 1 unread')),
    `a week says its day too: ${await described(page, 'Bea, 1 unread')}`,
  );
  await menuItem(page, 'Bea', 'End snooze');
  check(
    await until(page, 'bea') === undefined && await bell(page, 'Bea, 1 unread').count() === 0,
    'End snooze ends it',
  );

  // Several: only those not snoozed yet.
  const modifiers = [type === webkit ? 'Meta' : 'Control'];

  await row(page, 'Ali, 3 unread').click({ modifiers });
  await row(page, 'Bea, 1 unread').click();
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Snooze', exact: true }).click();
  check(
    await question(page).getByText('Snooze the chat with Bea?').count() === 1,
    'two selected, one snoozed: asked about the other',
  );
  await answer(page, 'Until I end it');
  check(await until(page, 'ali') === end && await until(page, 'bea') === NO_END, 'only that one is snoozed');
  check(await page.getByText(/^\d+ selected$/).count() === 0, 'and the selection ends');
  check(await described(page, 'Bea, 1 unread') === 'Snoozed', 'without an end it says only that');
  await row(page, 'Ali, 3 unread').click({ modifiers });
  await row(page, 'Bea, 1 unread').click();
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'End snooze', exact: true }).click();
  check(
    await until(page, 'ali') === undefined && await until(page, 'bea') === undefined,
    'both snoozed: End snooze',
  );
  await row(page, 'Ali, 3 unread').click({ modifiers });
  await row(page, 'Bea, 1 unread').click();
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Snooze', exact: true }).click();
  check(await question(page).getByText('Snooze 2 chats?').count() === 1, 'neither: "Snooze 2 chats?"');
  await answer(page, '8 hours');
  check(await until(page, 'ali') === await until(page, 'bea'), 'both until the same moment');

  // The Archived row: grey only while everything unread in it is snoozed.
  await menuItem(page, 'Ali', 'Archive');
  await menuItem(page, 'Bea', 'Archive');

  const together = 'Archived, 4 unread';

  await row(page, together).waitFor();
  check((await badge(page, together)).quiet, 'the Archived row\'s count is grey: both are snoozed');
  // Ends by itself.
  await snooze(page, 'bea', Math.round(await time(page)) + 700);
  check((await badge(page, together)).quiet, 'still, until one ends');
  check(
    await waitFor('the snooze over', 5, async () => !(await badge(page, together)).quiet),
    'then it is in the app\'s colour, by itself',
  );
  await row(page, together).click();
  check(await bell(page, 'Bea, 1 unread').count() === 0, 'and the row\'s bell is gone');
  check(await bell(page, 'Ali, 3 unread').count() === 1, 'the other\'s stays');
  await menuItem(page, 'Bea', 'Unarchive');
  await menuItem(page, 'Ali', 'Unarchive');

  // By keyboard alone.
  await page.getByRole('button', { name: 'Options for Bea' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Snooze', exact: true }).focus();
  await page.keyboard.press('Enter');
  await question(page).getByRole('button', { name: '1 week' }).focus();
  await page.keyboard.press('Enter');
  check(await bell(page, 'Bea, 1 unread').count() === 1, 'by keyboard too');
  check(
    await waitFor('the focus back', 3, () => page.evaluate(() => (
      document.activeElement?.getAttribute('aria-label') === 'Options for Bea'))),
    'and the focus is back on the chat\'s menu button',
  );

  // Kept.
  const kept = await until(page, 'bea');

  await saveHistory(page);
  // The contacts are saved as they change; nothing says when it is done.
  await pause(500);
  await page.reload();
  await row(page, 'Bea, 1 unread').waitFor();
  check(await until(page, 'bea') === kept, 'still snoozed after a reload');
  check((await badge(page, 'Bea, 1 unread')).quiet, 'and grey');

  const again = await page.evaluate(async () => {
    const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
    const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');

    contactKeys.set('new', await newContactKey());
  }).then(() => dispatch(page, 'store/thunks/invite/saveContact.ts', 'saveContact', {
    id: 'new',
    name: '',
    identity: 'j',
    secret: 't'.repeat(43),
    safety: 't',
    replaceId: 'bea',
  }));

  check(again === 'bea' && await until(page, 'bea') === kept, 'a new invite from them keeps it');

  await browser.close();
};

const phone = async (label, type, device, language = null) => {
  section(`On a phone: ${label}`);

  const { browser, page } = await user(type, label, device);

  await addContact(page, { id: 'ali', name: language ? 'سارة' : 'Sara Lee with a very long name indeed', mood: '🎉' });
  await addContact(page, { id: 'bea', name: language ? 'عمر' : 'Omar', favourite: true });
  await receive(page, 'ali', ...Array.from({ length: 120 }, (_, i) => `m${i}`));
  await receive(page, 'bea', 'one');

  if (language) {
    await dispatch(page, 'store/thunks/app/setLanguage.ts', 'setLanguage', language);
  }

  await snooze(page, 'ali', NO_END);
  await snooze(page, 'bea', Math.round(await time(page)) + HOUR_MS);
  await shot(page, `phone-${label}-1-list`);

  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  check(await fits(), 'the list fits the screen');
  await snooze(page, 'bea', null);
  await page.locator('nav [aria-haspopup="menu"]').first().click();
  await shot(page, `phone-${label}-2-menu`);
  // After Select, Contact info, Mark as read, Rename and Remove from favourites.
  await page.getByRole('menuitem').nth(5).click();
  check(await question(page).locator('button').count() === 5, 'its window: X and four lengths');
  await shot(page, `phone-${label}-3-window`);
  check(await fits(), 'which fits too');

  const small = await question(page).locator('button').evaluateAll(buttons => buttons
    .map(b => b.getBoundingClientRect()).filter(({ width, height }) => width < 44 || height < 44).length);

  check(small === 0, 'each big enough for a finger');
  await question(page).locator('button').last().click();
  check(await until(page, 'bea') === NO_END, 'a tap on the last one snoozes until it is ended');

  await browser.close();
};

await runParts({
  'flow chromium': () => flow(chromium, 'chromium'),
  'flow firefox': () => flow(firefox, 'firefox'),
  'flow webkit': () => flow(webkit, 'webkit'),
  'phone iphone': () => phone('iphone', webkit, devices['iPhone 13']),
  'phone android': () => phone('android', chromium, devices['Pixel 7']),
  'phone arabic': () => phone('arabic', chromium, devices['Pixel 7'], 'ar'),
});

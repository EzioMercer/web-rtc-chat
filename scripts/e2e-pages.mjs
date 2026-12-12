// A chat read in pages: 604 saved messages, three in March 2024 and the rest over four months of 2026 (ten every other
// day, then a reply to an old one), and after a reload only the last page loaded; scrolling up reads the pages before
// it a screen early, leaving what is on screen where it was, until the chat's first message; a reply's quote of a
// message not loaded shows, and a tap on it goes there (read with its neighbours), with the newer pages read while
// scrolling down and the button back to the newest; a day label opens the calendar, where only the days with messages
// can be chosen, between the chat's first and last months, and a day chosen shows its first message; its title opens
// the year's months and then the years, each only with messages; the first day of the week chosen in Formats. SQLite
// in Chromium, Firefox and WebKit, and IndexedDB in Chromium without WebAssembly (its times are sealed: the halving
// search). It reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-pages.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };
const PHONE = { width: 390, height: 760 };
// No WebAssembly (and no JIT), as in Apple's Lockdown Mode: the app saves in IndexedDB.
const NO_WASM = { args: ['--js-flags=--jitless'] };
const KEY = 'friend';
// Days from 1 August 2026: every other one has ten messages; the last one has only the reply.
const DAYS = 121;
const PER_DAY = 10;
// Messages long before the rest (in March 2024), the chat's first.
const OLD = 3;
const TOTAL = Math.ceil(DAYS / 2 - 1) * PER_DAY + 1 + OLD;
// The last message: a reply to msg 5.
const REPLY = `p.m${TOTAL - OLD - 1}`;
const PAGE = 50;

const { finish, note, section, problem } = report;

const check = (what, ok) => report.check(ok, what);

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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const shot = async (page, name) => {
  if (SHOTS) {
    // A window just opened fades in.
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// A contact, and the chat: message n is "msg n" (id p.m<n>), the last one a reply to msg 5. Then the chat is opened
// (nothing is unread, so only the last page is read at the next start) and everything saved.
const seed = page => page.evaluate(async ({ key, days, perDay, old }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { peerTextReceived } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const { clockState } = await import('/web-rtc-chat/src/core/time/clockState.ts');
  const contactKey = await newContactKey();
  // Their message's time is when it came: the app's clock is set to each one's time as it comes, then put back.
  const kept = { world: clockState.world, tick: clockState.tick };

  const arrive = (at, message) => {
    clockState.world = at;
    clockState.tick = performance.now();
    store.dispatch(peerTextReceived({ key, ...message }));
  };

  contactKeys.set(key, contactKey);
  store.dispatch(contactAdded({
    id: key,
    name: 'Friend',
    favourite: false,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: 'x',
    myKey: contactKey.publicKey,
    secrets: ['s'.repeat(43)],
    sendSecret: 's'.repeat(43),
    lastConnected: null,
  }));

  for (let i = 0; i < old; i += 1) {
    const at = new Date(2024, 2, 10, 9, i).getTime();

    arrive(at, { id: `p.old${i}`, text: `old ${i}` });
  }

  let n = 0;

  for (let day = 0; day < days - 1; day += 2) {
    for (let i = 0; i < perDay; i += 1) {
      const at = new Date(2026, 7, 1 + day, 9, i).getTime();

      arrive(at, { id: `p.m${n}`, text: `msg ${n}` });
      n += 1;
    }
  }

  arrive(new Date(2026, 7, days, 9, 0).getTime(), { id: `p.m${n}`, text: 'the reply', replyTo: 'p.m5' });
  clockState.world = kept.world;
  clockState.tick = kept.tick;
  store.dispatch(selectConversation(key));
  await historySaver.flush();
}, { key: KEY, days: DAYS, perDay: PER_DAY, old: OLD });

// What the store has of the chat: how many messages, the first and last loaded, and the gap marks.
const loaded = page => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { chat } = store.getState();
  const list = chat.conversations[key] ?? [];

  return { count: list.length, first: list[0]?.id, last: list.at(-1)?.id, gaps: chat.gaps[key] ?? [] };
}, KEY);

const engineIn = page => page.evaluate(async () => {
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');

  return kv.get('store');
});

const select = page => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');

  store.dispatch(selectConversation(key));
}, KEY);

// The message list (the scrolling element around the bubbles).
const list = page => page.locator('[data-id]').first().locator('xpath=../../..');

const scrollTo = (page, where) => list(page).evaluate((element, to) => {
  element.scrollTop = to === 'top' ? 0 : element.scrollHeight;
}, where);

// Where message `id` is on screen (its top), or null when it isn't drawn.
const topOf = (page, id) => page.evaluate((messageId) => {
  const element = document.querySelector(`[data-id="${CSS.escape(messageId)}"]`);

  return element ? element.getBoundingClientRect().top : null;
}, id);

// Whether message `id` is drawn inside the list's visible part.
const inView = (page, id) => page.evaluate((messageId) => {
  const element = document.querySelector(`[data-id="${CSS.escape(messageId)}"]`);
  const box = element?.getBoundingClientRect();
  const frame = element?.parentElement.parentElement.getBoundingClientRect();

  return Boolean(box && frame && box.bottom > frame.top && box.top < frame.bottom);
}, id);

// Whether message `id` is drawn whole inside the list's visible part.
const wholeInView = (page, id) => page.evaluate((messageId) => {
  const element = document.querySelector(`[data-id="${CSS.escape(messageId)}"]`);
  const box = element?.getBoundingClientRect();
  const frame = element?.parentElement.parentElement.getBoundingClientRect();

  return Boolean(box && frame && box.top >= frame.top && box.bottom <= frame.bottom);
}, id);

const run = async (type, { wasm = true, viewport = WIDE, shots = null } = {}) => {
  const label = wasm ? type.name() : `${type.name()}, no WebAssembly`;

  section(label);

  const browser = await type.launch(wasm ? {} : NO_WASM);
  const context = await newContext(browser, {
    viewport,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    deviceScaleFactor: shots ? 2 : 1,
  });
  const page = await context.newPage();

  const name = what => `${shots}-${what}`;

  page.on('pageerror', err => problem(`[${label}] page error: ${err.message}`));

  try {
    await page.goto(URL);
    await page.getByText('No protection', { exact: true }).click();
    await page.getByRole('button', { name: 'Create my identity' }).click();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    check(`[${label}] saved in ${wasm ? 'SQLite' : 'IndexedDB'}`, (await engineIn(page)) === (wasm ? 1 : 0));

    const started = Date.now();

    await seed(page);
    note(`${TOTAL} messages saved in ${Date.now() - started} ms`);
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();

    // At the start only the last page is read.
    const first = await loaded(page);

    check(
      `[${label}] after a reload only the last page: ${first.count} of ${TOTAL}`,
      first.count === PAGE && first.last === REPLY && first.gaps.length === 1,
    );

    await select(page);
    await page.getByText('the reply').waitFor();

    // The reply's quote: the message it answers, read on its own.
    const quote = page.locator(`[data-id="${REPLY}"] button`).filter({ hasText: 'msg 5' });

    check(`[${label}] a quote of a message not loaded shows`, await waitFor('the quote', 10, () => quote.isVisible()));

    const withQuote = await loaded(page);

    check(
      `[${label}] its original loaded on its own`,
      withQuote.count === PAGE + 1 && withQuote.gaps.includes('p.m5'),
    );
    check(
      `[${label}] the newest message stays at the end, whole`,
      await waitFor('the reply whole', 5, () => wholeInView(page, REPLY)),
    );
    await page.waitForTimeout(300);

    if (shots) {
      await shot(page, name('1-newest'));
    }

    // Scrolling up: the page before is read, and what was at the top stays where it was.
    const top = `p.m${TOTAL - OLD - PAGE}`;
    const before = await topOf(page, top);

    await scrollTo(page, 'top');

    const atTop = await topOf(page, top);
    const more = await waitFor('the page before', 10, async () => (await loaded(page)).count > PAGE + 1);
    const after = await topOf(page, top);

    note(`top message: ${before} before, ${atTop} at the top, ${after} after the page came`);
    check(`[${label}] scrolling up reads the page before`, more);
    check(`[${label}] what was on screen stays put`, atTop !== null && after !== null && Math.abs(after - atTop) < 2);

    // Up to the chat's first message: every page read once, nothing left out.
    let pages = 1;

    while (pages < 20 && (await loaded(page)).gaps.some(id => id !== 'p.m5')) {
      const count = (await loaded(page)).count;

      await scrollTo(page, 'top');
      await waitFor('another page', 10, async () => (await loaded(page)).count > count);
      pages += 1;
    }

    const whole = await loaded(page);

    await scrollTo(page, 'top');
    check(
      `[${label}] scrolled to the start: all ${whole.count} loaded in ${pages} pages, no gaps`,
      whole.count === TOTAL && whole.gaps.length === 0 && whole.first === 'p.old0',
    );
    check(`[${label}] the first message shows`, await waitFor('old 0', 5, () => inView(page, 'p.old0')));

    if (shots) {
      await shot(page, name('2-start'));
    }

    // Going to a message from a quote: read with its neighbours, shown in the middle.
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    await select(page);
    await waitFor('the quote again', 10, () => quote.isVisible());
    await quote.click();
    check(`[${label}] the quote goes to the message`, await waitFor('msg 5 in view', 10, () => inView(page, 'p.m5')));

    const around = await loaded(page);

    check(`[${label}] read with its neighbours`, around.count > PAGE + 10 && !around.gaps.includes('p.m5'));

    const newest = page.getByRole('button', { name: 'Go to the newest messages' });

    check(`[${label}] the button back to the newest shows`, await newest.isVisible());

    if (shots) {
      await page.waitForTimeout(200);
      await shot(page, name('3-quote'));
    }

    // Scrolling down from there reads the pages after it.
    const counted = around.count;

    await scrollTo(page, 'bottom');
    check(
      `[${label}] scrolling down reads the page after`,
      await waitFor('the page after', 10, async () => (await loaded(page)).count > counted),
    );
    await newest.click();
    check(
      `[${label}] back to the newest`,
      await waitFor('the reply in view', 5, () => inView(page, REPLY)),
    );
    check(`[${label}] and the button gone`, await waitFor('no button', 5, async () => !(await newest.isVisible())));

    // A date: the last day's label opens the calendar on its month.
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    await select(page);
    await page.getByText('the reply').waitFor();
    await page.getByTitle('Go to a date').filter({ hasText: /29 November/ }).click();

    const dialog = page.getByRole('dialog', { name: 'Go to a date' });

    const open = () => dialog.locator('button:not([disabled])[aria-label*=" 2026"]');

    await dialog.waitFor();
    check(`[${label}] the calendar opens on November`, await dialog.getByText('November 2026').isVisible());
    check(`[${label}] November: 15 days to choose`, await waitFor('November\'s days', 10, async () => (
      await open().count()) === 15));
    check(
      `[${label}] no next month`,
      await dialog.getByRole('button', { name: 'Next month' }).isDisabled(),
    );

    if (shots) {
      await shot(page, name('4-calendar'));
    }

    const previous = dialog.getByRole('button', { name: 'Previous month' });

    await previous.click();
    check(
      `[${label}] October: 15 days`,
      await waitFor('October\'s days', 10, async () => (await open().count()) === 15),
    );
    await previous.click();
    await previous.click();
    check(
      `[${label}] August: 16 days`,
      await waitFor('August\'s days', 10, async () => (await open().count()) === 16),
    );
    check(`[${label}] the months before August can be gone to`, !(await previous.isDisabled()));
    check(
      `[${label}] a day without messages can't be chosen`,
      await dialog.getByRole('button', { name: '2 August 2026', exact: true }).isDisabled(),
    );

    if (shots) {
      await shot(page, name('5-august'));
    }

    await dialog.getByRole('button', { name: '3 August 2026', exact: true }).click();
    check(`[${label}] the calendar closes`, await waitFor('no calendar', 5, async () => !(await dialog.count())));
    check(
      `[${label}] the day's first message shows`,
      await waitFor('msg 10 in view', 10, () => inView(page, 'p.m10')),
    );

    if (shots) {
      await page.waitForTimeout(200);
      await shot(page, name('6-date'));
    }

    // Only the day in view keeps its label at the top: the days before took theirs away with them.
    const labelsAtTop = await list(page).evaluate((element) => {
      const top = element.getBoundingClientRect().top;

      return [...element.querySelectorAll('[title="Go to a date"]')]
        .filter(label => Math.abs(label.getBoundingClientRect().top - top) < 30).map(label => label.textContent);
    });

    check(`[${label}] one label at the top: ${labelsAtTop.join(', ')}`, labelsAtTop.length === 1);

    // The year's months, then the years: only those with messages.
    await page.getByTitle('Go to a date').filter({ hasText: /^3 August$/ }).click();
    await dialog.getByRole('button', { name: 'August 2026', exact: true }).click();

    const year = dialog.locator('button:not([disabled])');

    const months = () => dialog.locator('button:not([disabled])[aria-label$=" 2026"]');

    check(
      `[${label}] the title opens 2026's months`,
      await dialog.getByRole('button', { name: '2026', exact: true }).isVisible(),
    );
    check(
      `[${label}] August to November can be chosen`,
      await waitFor('2026\'s months', 10, async () => (await months().count()) === 4),
    );
    check(`[${label}] no next year`, await dialog.getByRole('button', { name: 'Next year' }).isDisabled());
    check(`[${label}] a year before`, !(await dialog.getByRole('button', { name: 'Previous year' }).isDisabled()));

    if (shots) {
      await shot(page, name('7-months'));
    }

    await dialog.getByRole('button', { name: '2026', exact: true }).click();

    const yearButton = text => dialog.getByRole('button', { name: text, exact: true });

    check(`[${label}] the years: 2024 to 2026`, await waitFor('the years', 10, async () => (
      !(await yearButton('2024').isDisabled()) && !(await yearButton('2026').isDisabled()))));
    check(`[${label}] 2025, without messages, can't be chosen`, await yearButton('2025').isDisabled());

    if (shots) {
      await shot(page, name('8-years'));
    }

    await yearButton('2024').click();
    check(`[${label}] 2024: only March`, await waitFor('2024\'s months', 10, async () => (
      await year.filter({ hasText: /^March$/ }).count()) === 1 && (await dialog.locator(
      'button:not([disabled])[aria-label$=" 2024"]',
    ).count()) === 1));
    await dialog.getByRole('button', { name: 'March 2024', exact: true }).click();
    check(`[${label}] March 2024: one day`, await waitFor('March\'s days', 10, async () => (await dialog.locator(
      'button:not([disabled])[aria-label$=" 2024"]',
    ).count()) === 1));
    await dialog.getByRole('button', { name: '10 March 2024', exact: true }).click();
    check(`[${label}] its first message shows`, await waitFor('old 0 in view', 10, () => inView(page, 'p.old0')));

    // The first day of the week, chosen in Formats. A phone shows the chat alone: back to the list first.
    const back = page.getByRole('button', { name: 'Back to contacts' });
    const phone = await back.isVisible();

    if (phone) {
      await back.click();
    }

    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /^Formats/ }).click();

    const weekStart = page.getByLabel('First day of the week');
    const days = await weekStart.locator('option').allTextContents();

    check(`[${label}] the week starts as the region does, or on any day`, same(days, [
      'Automatic (Monday)',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]) && (await weekStart.evaluate(field => field.selectedOptions[0].textContent)) === 'Automatic (Monday)');
    await weekStart.selectOption({ label: 'Sunday' });

    if (shots) {
      await weekStart.scrollIntoViewIfNeeded();
      await shot(page, name('9-week-start'));
    }

    await waitFor('the windows closed', 10, async () => {
      await page.keyboard.press('Escape');

      return await page.locator('dialog[open]').count() === 0;
    });

    if (phone) {
      await select(page);
    }

    await page.getByTitle('Go to a date').last().click();

    const firstColumn = () => dialog.locator('[class*="weekday"]').first().textContent();

    check(`[${label}] then on Sunday`, await waitFor('Sunday first', 5, async () => (await firstColumn()) === 'Sun'));

    if (shots) {
      await shot(page, name('10-sunday'));
    }
  } catch (err) {
    report.fail(`[${label}] crashed: ${err.message}`);
  } finally {
    await browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await run(chromium, { shots: SHOTS && 'chromium' });
await run(chromium, { wasm: false });
await run(firefox);
await run(webkit, { viewport: PHONE, shots: SHOTS && 'webkit-phone' });
finish();

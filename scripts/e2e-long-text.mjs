// Long texts and long file names in a chat: a text longer than 20 lines shows them and Show more, which shows the rest
// in place without opening the message's menu; a shorter one has no button; a file name longer than 100 characters is
// cut in the middle, its end (with the extension) kept, the whole name in its title and shown by its own Show more
// (no menu, the file not opened); a reply's quote of it cut too; the message box takes at most 16,384 characters, and
// a text that long is sent whole. In Chromium, Firefox and WebKit, and as a phone.
//   npm run e2e -- long-text [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 760 };

const { note, section } = report;

const check = (what, ok) => report.check(ok, what);

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const LONG_NAME = `${'quarterly-report-with-a-very-long-name-'.repeat(4)}final-v2.pdf`;
const LINES = Array.from({ length: 30 }, (_, i) => `Line ${i + 1}`).join('\n');
const WORDS = 'All work and no play makes a long message. '.repeat(80).trim();

const addContact = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('friend', key);
  store.dispatch(contactAdded({
    id: 'friend',
    name: 'Friend',
    favourite: false,
    blocked: false,
    archived: false,
    verified: false,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: ['f'.repeat(43)],
    sendSecret: 'f'.repeat(43),
    lastConnected: null,
  }));
});

// As if Friend had sent them: three texts, a file with a long name, and our reply to that file.
const receive = page => page.evaluate(async ({ lines, words, name }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const at = Date.now() - 10_000;

  store.dispatch(chat.peerTextReceived({ key: 'friend', id: 'p.short', text: 'Just a short one', at }));
  store.dispatch(chat.peerTextReceived({ key: 'friend', id: 'p.lines', text: lines, at: at + 1 }));
  store.dispatch(chat.peerTextReceived({ key: 'friend', id: 'p.words', text: words, at: at + 2 }));
  store.dispatch(chat.fileAdded({ key: 'friend', file: {
    id: 'p.file',
    from: 'peer',
    name,
    size: 5,
    mime: 'application/pdf',
    url: null,
    transferred: 5,
    status: 1,
    at: at + 3,
  } }));
  store.dispatch(chat.messageQueued({ key: 'friend', id: 'reply', text: 'About that file', replyTo: 'p.file' }));
}, { lines: LINES, words: WORDS, name: LONG_NAME });

const bubbleOf = (page, id) => page.locator(`[data-id="${id}"]`);

const start = async (type, options) => {
  const browser = await type.launch();
  const context = await browser.newContext({ locale: 'en-GB', ...options });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await addContact(page);
  await receive(page);
  await page.getByRole('button', { name: /^Friend/ }).first().click();
  await bubbleOf(page, 'reply').waitFor();

  return { browser, page };
};

// How many lines of its text a bubble shows.
const shownLines = bubble => bubble.locator('span[dir="auto"]').first().evaluate((span) => {
  const height = parseFloat(getComputedStyle(span).lineHeight);

  return Math.round(span.getBoundingClientRect().height / height);
});

const run = async (type, name, options) => {
  section(`${type.name()}, ${name}`);

  const { browser, page } = await start(type, options);

  const more = bubble => bubble.getByRole('button', { name: 'Show more' });

  check('a short text has no Show more', await more(bubbleOf(page, 'p.short')).count() === 0);

  for (const id of ['p.lines', 'p.words']) {
    const bubble = bubbleOf(page, id);

    check(`${id}: Show more`, await more(bubble).count() === 1);
    check(`${id}: 20 lines shown`, await shownLines(bubble) === 20);
  }

  await shot(page, `${type.name()}-${name}-closed`);

  const lines = bubbleOf(page, 'p.lines');

  await more(lines).click();
  check('Show more shows the whole text', await shownLines(lines) === 30);
  check('Show more is gone once open', await more(lines).count() === 0);
  check('Show more opens no menu', await page.getByRole('menu').count() === 0);

  const label = bubbleOf(page, 'p.file').locator('span[title]');
  const shown = await label.textContent();

  check('a long file name is cut in the middle', shown.includes('…') && [...shown].length === 100);
  check('its end and extension stay', shown.endsWith(LONG_NAME.slice(-20)) && shown.endsWith('-final-v2.pdf'));
  check('its title is the whole name', await label.getAttribute('title') === LONG_NAME);
  check('its icon keeps its size', await bubbleOf(page, 'p.file').locator('svg').first()
    .evaluate(svg => Math.round(svg.getBoundingClientRect().width) === 22));
  check('it is drawn whole, its extension showing', await label.evaluate(span => span.scrollWidth <= span.clientWidth
    && getComputedStyle(span).textOverflow !== 'ellipsis'));

  const quote = await bubbleOf(page, 'reply').getByRole('button').first().textContent();

  check('the quote of it is cut the same way', quote.includes(shown));

  const file = bubbleOf(page, 'p.file');

  check('a long file name has Show more', await more(file).count() === 1);
  await file.scrollIntoViewIfNeeded();
  await shot(page, `${type.name()}-${name}-file-cut`);
  await more(file).click();
  check('Show more shows the whole name', await label.textContent() === LONG_NAME);
  check('Show more is gone once the name is whole', await more(file).count() === 0);
  check('Show more on a name opens no menu and no file', await page.getByRole('menu').count() === 0
  && page.context().pages().length === 1);
  check('the whole name fits the bubble', await label.evaluate(span => span.scrollWidth <= span.clientWidth));
  await shot(page, `${type.name()}-${name}-file-whole`);

  const box = page.locator('form textarea');

  check('the box says it takes 16,384 characters', await box.getAttribute('maxlength') === '16384');
  await box.click();
  await page.keyboard.insertText('y'.repeat(17_000));
  check('typing more stops at 16,384', (await box.inputValue()).length === 16_384);
  await page.getByRole('button', { name: 'Send', exact: true }).click();

  const sent = await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');

    return store.getState().chat.conversations.friend.at(-1).text?.length;
  });

  check('a text of 16,384 characters is sent whole', sent === 16_384);
  await page.getByRole('button', { name: 'Show more' }).last().scrollIntoViewIfNeeded();
  await shot(page, `${type.name()}-${name}-max`);
  await lines.scrollIntoViewIfNeeded();
  await shot(page, `${type.name()}-${name}-open`);
  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

const computer = type => run(type, 'a computer', { viewport: WIDE, deviceScaleFactor: SHOTS ? 2 : 1 });

await runParts({
  chromium: () => computer(chromium),
  firefox: () => computer(firefox),
  webkit: () => computer(webkit),
  iphone: () => run(webkit, 'an iPhone', devices['iPhone 13']),
  android: () => run(chromium, 'an Android phone', devices['Pixel 7']),
});

// Long texts and long file names in a chat: a text longer than 20 lines shows them and Show more, which shows the rest
// in place without opening the message's menu; a shorter one has no button; a file name longer than 100 characters is
// cut in the middle, its end (with the extension) kept, the whole name in its title and shown by its own Show more
// (no menu, the file not opened); a reply's quote of it cut too; the message box takes at most 16,384 characters, and
// a text that long is sent whole. In Chromium, Firefox and WebKit, and as a phone. Then the message box on screens as
// dense as phones' are: it grows with the text and can be scrolled (so shows a scrollbar) only past six lines, in the
// three browsers and where the browser can't make it grow by itself; and empty it is as high as its placeholder.
//   npm run e2e -- long-text [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { SHOTS } from './lib/shots.mjs';
import { shot } from './lib/shot.mjs';
import { addContact } from './lib/addContact.mjs';
import { newUser } from './lib/newUser.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 760 };
const SMALL = { viewport: { width: 360, height: 700 } };

const { section } = report;

const check = (what, ok) => report.check(ok, what);

const LONG_NAME = `${'quarterly-report-with-a-very-long-name-'.repeat(4)}final-v2.pdf`;
const LINES = Array.from({ length: 30 }, (_, i) => `Line ${i + 1}`).join('\n');
const WORDS = 'All work and no play makes a long message. '.repeat(80).trim();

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
  const { browser, page } = await newUser(type, type.name(), { locale: 'en-GB', ...options });

  await addContact(page, { id: 'friend', name: 'Friend' });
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

    return store.getState().chat.friend.messages.at(-1).text?.length;
  });

  check('a text of 16,384 characters is sent whole', sent === 16_384);
  await page.getByRole('button', { name: 'Show more' }).last().scrollIntoViewIfNeeded();
  await shot(page, `${type.name()}-${name}-max`);
  await lines.scrollIntoViewIfNeeded();
  await shot(page, `${type.name()}-${name}-open`);
  await browser.close();
};

const computer = type => run(type, 'a computer', { viewport: WIDE, deviceScaleFactor: SHOTS ? 2 : 1 });

// Text sizes the browser may be set to: with each, a line is another part of a pixel high.
const TEXT_SIZES = Array.from({ length: 13 }, (_, i) => 14 + i);

const linesOf = count => Array.from({ length: count }, (_, i) => `${i + 1}`).join('\n');

// Runs in the page, before the app.
const withoutFieldSizing = () => {
  const supports = CSS.supports.bind(CSS);

  CSS.supports = (...args) => args[0] !== 'field-sizing' && supports(...args);
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');

    style.textContent = 'textarea { field-sizing: fixed !important; }';
    document.head.append(style);
  });
};

// `own`: the browser is made not to know field-sizing, so the app sizes the box.
const grows = async (type, scale, own = false) => {
  const label = `${type.name()}, ${scale} pixels to one${own ? ', sized by the app' : ''}`;

  section(`The message box: ${label}`);

  // Chromium lays out in the screen's own pixels only when the whole browser has that scale, not just the page.
  const { browser, page } = await newUser(type, label, type === chromium
    ? {
        viewport: null,
        launch: {
          args: [`--force-device-scale-factor=${scale}`, '--window-size=500,900'],
        },
        ready: context => (own ? context.addInitScript(withoutFieldSizing) : undefined),
      }
    : { viewport: { width: 500, height: 900 }, deviceScaleFactor: scale });

  try {
    await page.getByRole('button', { name: 'Notes', exact: true }).click();

    const box = page.locator('form textarea');

    await box.waitFor();
    check(
      own ? 'the app sizes it' : 'the browser sizes it',
      await box.evaluate(element => getComputedStyle(element).fieldSizing === 'fixed' && element.style.height !== '')
      === own,
    );

    // How far it can be scrolled and how high it is, with this many lines, in each text size.
    const measure = async (count) => {
      const found = [];

      for (const size of TEXT_SIZES) {
        await page.evaluate((px) => {
          document.documentElement.style.fontSize = `${px}px`;
        }, size);
        // Sized again, whatever was in it.
        await box.fill('other');
        await box.fill(linesOf(count));
        found.push(await box.evaluate((element) => {
          element.scrollTop = 0;
          element.scrollTop = 1000;

          return { scrolled: element.scrollTop, height: element.offsetHeight };
        }));
      }

      return found;
    };

    const empty = await measure(0);
    const one = await measure(1);
    const three = await measure(3);
    const six = await measure(6);
    const seven = await measure(7);

    const still = found => found.every(({ scrolled }) => scrolled === 0);

    check('empty, nothing to scroll', still(empty));
    check('one line, nothing to scroll', still(one));
    check('three lines, nothing to scroll', still(three));
    check('six lines, nothing to scroll', still(six));
    check('seven lines scroll', seven.every(({ scrolled }) => scrolled > 5));
    check('as high empty as with one line', empty.every(({ height }, i) => Math.abs(height - one[i].height) <= 1));
    check('it grows with the lines', one.every(({ height }, i) => height < three[i].height
      && three[i].height < six[i].height && seven[i].height - six[i].height < 5));
  } finally {
    await browser.close();
  }
};

// Empty, the box shows the whole of its placeholder, however many lines that takes.
const hint = async (type, options, own = false) => {
  section(`The placeholder: ${type.name()}${own ? ', sized by the app' : ''}`);

  const { browser, page } = await start(type, {
    ...options,
    ready: context => (own ? context.addInitScript(withoutFieldSizing) : undefined),
  });

  try {
    const box = page.locator('form textarea');

    // How high it is, and how high its placeholder is as a plain text of that width.
    const measure = () => box.evaluate((element) => {
      const probe = document.createElement('div');
      const { font, padding, lineHeight } = getComputedStyle(element);

      Object.assign(probe.style, {
        position: 'absolute',
        boxSizing: 'border-box',
        width: `${element.offsetWidth}px`,
        border: '1px solid',
        whiteSpace: 'pre-wrap',
        font,
        padding,
        lineHeight,
      });
      probe.textContent = element.placeholder;
      document.body.append(probe);

      const needs = probe.offsetHeight;

      probe.remove();
      element.scrollTop = 1000;

      return { height: element.offsetHeight, needs, line: parseFloat(lineHeight), scrolled: element.scrollTop };
    });

    for (const size of [16, 24, 32]) {
      await page.evaluate((px) => {
        document.documentElement.style.fontSize = `${px}px`;
      }, size);
      await box.fill('a');

      const one = await measure();

      await box.fill('');

      const empty = await measure();

      check(`text of ${size}: its placeholder takes several lines`, empty.needs > one.height + size / 2);
      check('all of it is seen', empty.height >= empty.needs - 1 && empty.height <= empty.needs + 3);
      check('nothing to scroll', empty.scrolled === 0);
      check('with a letter it is one line high', one.height < empty.height - one.line / 2);
      await shot(page, `${type.name()}${own ? '-own' : ''}-placeholder-${size}`);
    }
  } finally {
    await browser.close();
  }
};

await runParts({
  'chromium': () => computer(chromium),
  'firefox': () => computer(firefox),
  'webkit': () => computer(webkit),
  'iphone': () => run(webkit, 'an iPhone', devices['iPhone 13']),
  'android': () => run(chromium, 'an Android phone', devices['Pixel 7']),
  'box chromium': () => grows(chromium, 3.25),
  'box chromium sparse': () => grows(chromium, 2.625),
  'box firefox': () => grows(firefox, 3),
  'box webkit': () => grows(webkit, 3),
  'box own': () => grows(chromium, 3.25, true),
  'box own sparse': () => grows(chromium, 2.625, true),
  'placeholder chromium': () => hint(chromium, SMALL),
  'placeholder firefox': () => hint(firefox, SMALL),
  'placeholder iphone': () => hint(webkit, devices['iPhone 13']),
  'placeholder own': () => hint(chromium, SMALL, true),
});

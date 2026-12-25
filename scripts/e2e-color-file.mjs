// A colour file (Settings, Appearance), in Chromium, Firefox and WebKit: Save these colours downloads one with every
// colour, which changes nothing when opened again; one with a few colours changed gives the app just those, in the
// themes it names, kept after a reload and there from the first paint; a hostile one gets nothing but colours in (no
// request to its server, no other styles), and what wasn't used is said; one nobody can read is warned about, and
// Settings stay in the app's own colours, so one gets back; a file with no colours is refused and changes nothing.
//   npm run e2e -- color-file [--shots=folder]
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { SHOTS } from './lib/shots.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { runParts } from './lib/runParts.mjs';
import { soon } from './lib/soon.mjs';
import { report } from './report.mjs';

const { check, note, section } = report;

const GOLD = 'rgb(255, 215, 0)';
const OWN = 'rgb(63, 96, 222)';
const EVIL = 'evil.example';

const HOSTILE = `
  @import url(https://${EVIL}/import.css);
  @font-face { font-family: Inter; src: url(https://${EVIL}/font.woff2); }
  :root {
    --blue-70: url(https://${EVIL}/core.png);
    --gray-15: #fff"} body { display: none } x { color: "red;
    --nobody: #ffffff;
  }
  [data-theme='light'] {
    --surface-app: url(https://${EVIL}/app.png);
    --surface-chat: image-set("https://${EVIL}/chat.png" 1x);
    --surface-panel: env(x) url(https://${EVIL}/panel.png);
    --fill-accent: gold /* not grey */;
    background: url(https://${EVIL}/page.png);
  }
  [data-theme='light'] button { display: none; background: url(https://${EVIL}/button.png); }
  @media (min-width: 1px) { [data-theme='light'] { --fill-mark: red; } }
  body { display: none; }
`;

// What must never pass for a colour, in any browser: each would put more than a colour into the page's styles.
const NOT_COLORS = [
  `url(https://${EVIL}/x)`,
  `red url(//${EVIL}/x)`,
  `env(x) url(//${EVIL}/x)`,
  `attr(title)`,
  'var(--unknown)',
  `var(--blue-70, url(//${EVIL}/x))`,
  `color-mix(in srgb, var(--blue-70) 50%, url(//${EVIL}/x))`,
  'rgb(1 2 3',
  '#fff;color:red',
  '#fff}body{display:none',
  '#fff /*',
  '\\75 rl(x)',
  'inherit',
  'currentcolor',
  '12px',
  'nonsense',
  '',
];

const COLORS = [
  '#FFE14D',
  '#fffc',
  'gold',
  'transparent',
  'rgb(1 2 3 / 0.5)',
  'hsl(120deg 50% 50%)',
  'oklch(0.7 0.1 200)',
  'var( --blue-70 )',
  'color-mix(in srgb, var(--gray-0) 88%, transparent)',
];

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/color-file-${name}.png` });
  }
};

const backOf = locator => locator.evaluate(element => getComputedStyle(element).backgroundColor);

const addContact = page => backOf(page.locator('button', { hasText: 'Add contact' }));

// How the app draws a name of the themes: on the page, or in the window that is open.
const drawn = (page, name, inWindow = false) => page.evaluate(([color, inside]) => {
  const place = inside ? document.querySelector('dialog[open]') : document.body;
  const probe = place.appendChild(document.createElement('i'));

  probe.style.color = `var(--${color})`;

  const shown = getComputedStyle(probe).color;

  probe.remove();

  return shown;
}, [name, inWindow]);

const openAppearance = async (page) => {
  await page.locator('button[aria-label="Settings"]').click();
  await page.getByRole('button', { name: /^Appearance/ }).click();
  await page.getByRole('button', { name: 'Open a colour file' }).waitFor();
};

const openFile = (page, text, name = 'mine.css') => page.locator('dialog[open] input[type="file"]')
  .setInputFiles({ name, mimeType: 'text/css', buffer: Buffer.from(text) });

const said = (page, words) => page.getByText(words).first().waitFor({ timeout: 4000 }).then(() => true, () => false);

const save = async (page) => {
  const download = page.waitForEvent('download');

  await page.getByRole('button', { name: 'Save these colours' }).click();

  const file = await download;

  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') };
};

const run = async (type) => {
  const name = type.name();

  section(name);

  const browser = await type.launch();

  try {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 900 },
      locale: 'en-GB',
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });

    const asked = [];

    await context.route(url => url.hostname === EVIL, (route) => {
      asked.push(route.request().url());

      return route.abort();
    });
    await context.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        window.colouredEarly ??= Boolean(document.getElementById('colors')?.textContent);
      });
    });

    const page = await context.newPage();

    page.on('pageerror', err => note(`[page error] ${err.message}`));
    await page.goto(APP_URL);
    await page.getByText('No protection', { exact: true }).waitFor();
    await createIdentity(page);

    const wrong = await page.evaluate(async ([bad, good]) => {
      const { isColorValue } = await import('/web-rtc-chat/src/core/theme/colors/isColorValue.ts');

      return [...bad.filter(value => isColorValue(value, true)), ...good.filter(value => !isColorValue(value, true))];
    }, [NOT_COLORS, COLORS]);

    check(wrong.length === 0, `only colours pass for colours (${wrong.join(' | ')})`);

    await openAppearance(page);
    await shot(page, `${name}-window`);

    const own = await save(page);

    check(own.name === 'p2p-chat-colours.css', `saved as ${own.name}`);
    check(
      [
        '--blue-70: #3f60de;',
        '[data-theme=\'light\'] {',
        '[data-theme=\'dark-contrast\'] {',
        '--fill-accent: var(--blue-70);',
      ].every(line => own.text.includes(line)),
      'with the core colours and every theme\'s',
    );
    await openFile(page, own.text);
    check(await said(page, 'nothing in the file is changed'), 'opened unchanged: said so');
    check(await page.getByLabel('Blue').isChecked(), 'and the app keeps its own blue');

    // A few colours of the whole file changed, and black words for them.
    const light = own.text.indexOf('[data-theme=\'light\']');

    const golden = own.text.slice(0, light) + own.text.slice(light)
      .replace('--fill-accent: var(--blue-70);', '--fill-accent: gold;')
      .replace('--fill-accent-hover: var(--blue-75);', '--fill-accent-hover: #e6c200;')
      .replace('--text-on-accent: var(--gray-0);', '--text-on-accent: #000;');

    await openFile(page, golden);
    check(await said(page, 'The colours are from a file now'), 'a changed file: used');
    await soon(async () => await addContact(page) === GOLD, 3000);
    check(await addContact(page) === GOLD, `its colour on a button (${await addContact(page)})`);
    check(await page.getByText('hard to see').count() === 0, 'nothing in it is hard to see');
    check(await page.getByText('Not used').count() === 0, 'and all of it is known');
    check(
      await page.getByRole('group', { name: 'Colour' }).getByRole('radio', { checked: true }).count() === 0,
      'none of the colours to choose is chosen',
    );
    check(await drawn(page, 'fill-accent', true) === GOLD, 'the window has them too, as they can be read');
    await shot(page, `${name}-gold`);

    const again = await save(page);

    check(again.text === golden, 'saved again: the same file');
    await page.getByRole('group', { name: 'Theme' }).getByLabel('Dark').check();
    await soon(async () => await addContact(page) === OWN, 3000);
    check(await addContact(page) === OWN, 'the dark theme, not in it, is as it was');
    await page.getByRole('group', { name: 'Theme' }).getByLabel('Light').check();
    await page.reload();
    await page.locator('button', { hasText: 'Add contact' }).waitFor();
    check(await addContact(page) === GOLD, 'kept after a reload');
    check(await page.evaluate(() => window.colouredEarly), 'and there before the app\'s code');

    await openAppearance(page);
    check(await said(page, 'The colours are from a file now'), 'the window says so again');

    await openFile(page, HOSTILE);
    check(await said(page, /Not used.*--blue-70.*--nobody.*--surface-app/), 'a hostile file: what wasn\'t used is said');
    await page.waitForTimeout(300);
    check(await addContact(page) === GOLD, 'its one good colour is');
    check(asked.length === 0, `nothing asked of its server (${asked.join(', ')})`);
    check(await page.evaluate(() => getComputedStyle(document.body).display) !== 'none', 'and no style of its own');
    check(await drawn(page, 'fill-mark') === OWN, 'nor what it says only for some screens');
    await page.reload();
    await page.locator('button', { hasText: 'Add contact' }).waitFor();
    check(asked.length === 0, 'nor after a reload');

    // White on white, in the light themes only.
    await openAppearance(page);
    await openFile(page, `:root { --blue-70: #fff; --gray-95: #fff; --gray-65: #fff }
      [data-theme="light"] { --fill-accent: white; --surface-app: transparent }`);
    check(await said(page, 'Some text or icons are hard to see'), 'nothing to read: a warning');
    check(await drawn(page, 'text-main') === 'rgb(255, 255, 255)', 'the app is white on white');
    check(await drawn(page, 'text-main', true) === 'rgb(21, 27, 44)', 'the window is in our own colours');
    check(await drawn(page, 'text-accent', true) === OWN, 'all of it');
    await page.getByText(/^Which ones/).click();

    const rows = (await page.locator('dialog[open] details li').allInnerTexts())
      .map(row => row.replaceAll('\u00a0', ' '));

    check(
      rows.includes('--text-main / --surface-panel: 1 < 4.5') && !rows.some(row => /Infinity|NaN|undefined/.test(row)),
      `which ones is said (${rows.length})`,
    );
    await shot(page, `${name}-unreadable`);
    await page.reload();
    await page.locator('button[aria-label="Settings"]').click();
    await page.getByRole('button', { name: /^Appearance/ }).waitFor();
    check(await drawn(page, 'text-main', true) === 'rgb(21, 27, 44)', 'Settings too, also after a reload');
    await page.getByRole('button', { name: /^Appearance/ }).click();

    await openFile(page, 'just some words', 'words.txt');
    check(await said(page, 'There are no colours for the app in this file'), 'a file without colours: refused');
    check(await drawn(page, 'text-main') === 'rgb(255, 255, 255)', 'and the colours stay');
    await openFile(page, `:root { --blue-70: #000; }${' '.repeat(300_000)}`);
    await soon(async () => await page.getByRole('alert').count() === 1, 2000);
    check(await drawn(page, 'text-main') === 'rgb(255, 255, 255)', 'one far too big isn\'t read');

    await page.getByRole('group', { name: 'Colour' }).getByLabel('Pink').check();
    await soon(async () => await addContact(page) === 'rgb(216, 27, 96)', 3000);
    check(await addContact(page) === 'rgb(216, 27, 96)', 'a colour chosen leaves the file');
    check(await page.getByRole('alert').count() === 0, 'and what was said about it goes');

    const pink = await save(page);

    check(pink.text.includes('--fill-accent: #d81b60;'), 'a chosen colour is saved with all that is made from it');
    await openFile(page, pink.text);
    check(await said(page, 'The colours are from a file now'), 'and opened again');
    check(await addContact(page) === 'rgb(216, 27, 96)', 'is the same');
    check(await page.getByText(/hard to see|Not used/).count() === 0, 'and can all be read');
    await page.getByRole('group', { name: 'Colour' }).getByLabel('Blue').check();
    await soon(async () => await addContact(page) === OWN, 3000);
    check(await addContact(page) === OWN, 'Blue: the app\'s own again');
    check(
      !(await page.evaluate(() => localStorage.getItem('web-rtc-chat:theme')) ?? '').includes('file'),
      'and nothing of the file is saved',
    );
  } finally {
    await browser.close();
  }

  note(`${name} done`);
};

await runParts({
  chromium: () => run(chromium),
  firefox: () => run(firefox),
  webkit: () => run(webkit),
});

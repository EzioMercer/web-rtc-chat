// The app's languages. First, in one page, the engine: texts with {placeholders} and plural forms (English, Russian,
// Japanese, Arabic), numbers written the language's way, English for a text a language lacks, a missing value left
// visible, the device's language picked from the browser's list, and a language's file loaded only when chosen.
// Then in Chromium, Firefox and WebKit: the setup screen in the device's language and its picker, the choice shown
// at once without a reload, kept after one, <html lang>, the Settings dialog's own picker, back to the device's
// language, every language in Settings on a phone-sized window (its text, <html dir>, nothing wider than the screen),
// an Arabic device mirrored (contacts on the right, arrows turned round), and in Chromium a change of the browser's
// languages followed while following the device. It reaches into
// the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-language.mjs [screenshot folder]
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const failures = [];
// Every language file, by code, to know what each should show.
const LOCALES = Object.fromEntries(readdirSync(new globalThis.URL('../src/locales/', import.meta.url))
  .filter(file => file.endsWith('.json'))
  .map(file => [
    file.slice(0, -5),
    JSON.parse(readFileSync(new globalThis.URL(`../src/locales/${file}`, import.meta.url), 'utf8')),
  ]));
const RIGHT_TO_LEFT = ['ar'];

const log = message => console.log(`${new Date().toISOString().slice(11, 19)} ${message}`);

const check = (ok, what) => {
  log(`${ok ? 'PASS' : 'FAIL'} ${what}`);

  if (!ok) {
    failures.push(what);
  }
};

const same = (got, want, what) => check(
  JSON.stringify(got) === JSON.stringify(want),
  `${what}: ${JSON.stringify(got)}`,
);

// The engine, in a page of the app (the dev server serves its modules).
const engine = async () => {
  log('--- engine');

  const browser = await chromium.launch();
  const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
  const asked = [];

  page.on('request', (request) => {
    if (request.url().includes('/src/locales/')) {
      asked.push(new globalThis.URL(request.url()).pathname);
    }
  });
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).waitFor();

  same(asked.filter(path => !path.endsWith('/en.json')), [], 'no other language file is loaded for an English device');

  const result = await page.evaluate(async () => {
    const { translate } = await import('/web-rtc-chat/src/core/i18n/translate.ts');
    const { loadedTexts } = await import('/web-rtc-chat/src/core/i18n/state.ts');
    const { loadLanguage } = await import('/web-rtc-chat/src/core/i18n/loadLanguage.ts');
    const { pickLanguage } = await import('/web-rtc-chat/src/core/i18n/pickLanguage.ts');

    const relays = (language, count) => translate(language, 'settings.relays.connected', { connected: 2, count });

    const out = {};

    out.plain = translate('en', 'settings.title');
    out.placeholder = translate('en', 'language.device', { language: 'English' });
    out.missingValue = translate('en', 'language.device');
    out.enOne = relays('en', 1);
    out.enOther = relays('en', 5);
    out.unknownLanguage = translate('xx', 'settings.title');

    await loadLanguage('ru');
    out.ru = translate('ru', 'settings.title');
    out.ruRelays = relays('ru', 21);

    // Made-up texts to check that each language's plural form is picked.
    const forms = { one: 'one {count}', two: 'two {count}', few: 'few {count}', many: 'many {count}', zero: 'zero' };

    for (const language of ['ru', 'ja', 'ar']) {
      const texts = { ...loadedTexts.get(language) };

      texts['settings.relays.connected'] = { ...forms, other: 'other {count}' };
      loadedTexts.set(language, texts);
    }

    const counts = [0, 1, 2, 3, 5, 11, 21, 22, 100, 1000, 1.5];

    out.forms = Object.fromEntries(['ru', 'ja', 'ar'].map(language => [
      language,
      counts.map(count => translate(language, 'settings.relays.connected', { count })),
    ]));
    loadedTexts.delete('ja');
    loadedTexts.delete('ar');
    // A text the file lacks is English.
    loadedTexts.set('de', {});
    out.fallback = translate('de', 'settings.title');
    loadedTexts.delete('de');
    // Numbers the language's way.
    out.number = translate('ru', 'language.device', { language: 12345.5 });

    out.pick = [
      ['ru-RU'],
      ['RU'],
      ['he', 'ru'],
      ['he'],
      ['en-GB'],
      ['en-US', 'ru'],
      ['zh-TW', 'ru'],
      ['x-bad', 'ru'],
      [],
      ['pt-PT'],
      ['pt'],
      ['zh-CN'],
      ['zh-SG'],
      ['zh'],
      ['zh-Hant', 'ja'],
      ['az-Latn-AZ'],
      ['ar-EG'],
      ['bn-IN'],
      ['hi-Latn', 'uk'],
      ['es-MX'],
      ['de-AT'],
    ].map(list => pickLanguage(list));

    return out;
  });

  same(result.plain, 'Settings', 'a plain text');
  same(result.placeholder, 'Same as device (English)', 'a placeholder filled');
  same(result.missingValue, 'Same as device ({language})', 'a placeholder without a value stays visible');
  same(result.enOne, '2 of 1 relay connected. Relays only pass on connection requests.', 'English "one"');
  same(result.enOther, '2 of 5 relays connected. They only pass on connection requests.', 'English "other"');
  same(result.unknownLanguage, 'Settings', 'a language without a file shows English');
  same(result.ru, 'Настройки', 'Russian loaded');
  same(
    result.ruRelays,
    'Подключено 2 из 21 ретранслятора. Ретрансляторы только передают запросы на подключение.',
    'Russian count (21 takes the "one" form)',
  );
  same(
    result.forms.ru,
    'many 0|one 1|few 2|few 3|many 5|many 11|one 21|few 22|many 100|many 1\u00a0000|other 1,5'.split('|'),
    'Russian plural forms (and its digits, separators)',
  );
  same(
    result.forms.ja,
    ['0', '1', '2', '3', '5', '11', '21', '22', '100', '1,000', '1.5'].map(number => `other ${number}`),
    'Japanese: one form',
  );
  same(
    result.forms.ar.map(text => text.split(' ')[0]),
    ['zero', 'one', 'two', 'few', 'few', 'many', 'many', 'many', 'other', 'other', 'other'],
    'Arabic plural forms',
  );
  same(result.fallback, 'Settings', 'a text a language lacks is English');
  same(result.number, 'Как на устройстве (12\u00a0345,5)', 'numbers in Russian');
  same(
    result.pick,
    'ru ru ru en en en ru ru en pt-BR pt-BR zh-Hans zh-Hans zh-Hans ja az ar bn uk es de'.split(' '),
    'the device\'s language picked',
  );
  same(asked.filter(path => !path.endsWith('/en.json')).length, 1, 'Russian\'s file loaded once, when asked');

  await browser.close();
};

const html = page => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));

const shoot = async (page, name) => {
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const run = async (type, name) => {
  log(`--- ${name}`);

  const browser = await type.launch();
  const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 1000, height: 800 } });
  const page = await context.newPage();

  page.on('pageerror', err => log(`[${name} error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).waitFor();
  same(await html(page), { lang: 'en', dir: 'ltr' }, `${name}: an English device starts in English`);

  // The setup screen's picker.
  const picker = page.getByRole('combobox', { name: 'Language' });

  same(
    await picker.locator('option').allTextContents(),
    [
      'Same as device (English)',
      'العربية — Arabic',
      'Azərbaycan — Azerbaijani',
      'বাংলা — Bangla',
      'Português (Brasil) — Brazilian Portuguese',
      'English',
      'Français — French',
      'Deutsch — German',
      'हिन्दी — Hindi',
      'Italiano — Italian',
      '日本語 — Japanese',
      '한국어 — Korean',
      'Polski — Polish',
      'Русский — Russian',
      '简体中文 — Simplified Chinese',
      'Español — Spanish',
      'Türkçe — Turkish',
      'Українська — Ukrainian',
    ],
    `${name}: the setup screen's choices`,
  );
  await picker.selectOption('ru');
  await page.getByRole('combobox', { name: 'Язык' }).waitFor();
  same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: Russian chosen on the setup screen, no reload`);

  const ruChoices = await page.getByRole('combobox', { name: 'Язык' }).locator('option').allTextContents();

  same(
    [ruChoices.length, ruChoices[0], ruChoices.includes('English — Английский'), ruChoices.includes('Русский')],
    [18, 'Как на устройстве (English)', true, true],
    `${name}: the choices named in Russian`,
  );

  // The setup screen itself is in Russian, and the choice is kept for after the setup.
  await page.getByText('Без защиты', { exact: true }).click();
  await page.getByRole('button', { name: 'Создать учётную запись' }).click();
  await page.getByRole('button', { name: 'Настройки' }).click();
  await page.getByRole('heading', { name: 'Настройки' }).waitFor();
  check(await page.getByRole('heading', { name: 'Защита от эха' }).isVisible(), `${name}: Settings is in Russian`);
  await shoot(page, `${name}-settings-ru`);

  // Kept after a reload, before the first screen.
  await page.reload();
  await page.getByRole('button', { name: 'Настройки' }).waitFor();
  same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: Russian kept after a reload`);
  await page.getByRole('button', { name: 'Настройки' }).click();
  await page.getByRole('heading', { name: 'Настройки' }).waitFor();

  // Back to the device's language from Settings.
  await page.getByRole('combobox', { name: 'Язык' }).selectOption('device');
  await page.getByRole('heading', { name: 'Settings' }).waitFor();
  same(await html(page), { lang: 'en', dir: 'ltr' }, `${name}: back to the device's language`);
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  check(await page.getByRole('heading', { name: 'Settings' }).isVisible(), `${name}: the device's language kept`);

  // A Russian device starts in Russian.
  const ruContext = await browser.newContext({ locale: 'ru-RU' });
  const ruPage = await ruContext.newPage();

  await ruPage.goto(URL);
  await ruPage.getByRole('combobox', { name: 'Язык' }).waitFor();
  same(await html(ruPage), { lang: 'ru', dir: 'ltr' }, `${name}: a Russian device starts in Russian`);
  same(
    (await ruPage.getByRole('combobox', { name: 'Язык' }).locator('option').first().textContent()),
    'Как на устройстве (Русский)',
    `${name}: "same as device" names the device's language`,
  );

  if (type === chromium) {
    // The browser's languages change while following the device.
    await ruPage.evaluate(() => {
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US'], configurable: true });
      window.dispatchEvent(new Event('languagechange'));
    });
    await ruPage.getByRole('combobox', { name: 'Language' }).waitFor();
    same(await html(ruPage), { lang: 'en', dir: 'ltr' }, `${name}: a change of the browser's languages is followed`);
  }

  // Every language, chosen in Settings on a phone-sized window: its own text, <html lang dir>, and nothing wider
  // than the screen (long words pushing the layout out).
  const small = await browser.newContext({ locale: 'en-GB', viewport: { width: 360, height: 740 } });
  const smallPage = await small.newPage();

  await smallPage.goto(URL);
  await smallPage.getByText('No protection', { exact: true }).click();
  await smallPage.getByRole('button', { name: 'Create my identity' }).click();
  await smallPage.getByRole('button', { name: 'Settings' }).click();

  for (const code of Object.keys(LOCALES).filter(code => code !== 'en')) {
    await smallPage.locator('select').first().selectOption(code);
    await smallPage.getByRole('heading', { name: LOCALES[code]['settings.title'], exact: true }).waitFor();

    const shown = await smallPage.evaluate(() => {
      const body = document.querySelector('[role="dialog"]');
      const wide = [...body.querySelectorAll('*')].filter(el => el.scrollWidth > el.clientWidth + 1
        && getComputedStyle(el).overflowX !== 'hidden' && getComputedStyle(el).overflowX !== 'clip'
        && el.tagName !== 'SELECT' && el.tagName !== 'svg' && el.clientWidth > 0);

      return {
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        page: document.documentElement.scrollWidth <= window.innerWidth,
        wide: wide.map(el => el.className || el.tagName),
      };
    });

    same(
      shown,
      { lang: code, dir: RIGHT_TO_LEFT.includes(code) ? 'rtl' : 'ltr', page: true, wide: [] },
      `${name}: ${code} in Settings on a phone`,
    );
    await shoot(smallPage, `${name}-settings-${code}`);
  }

  await small.close();

  // An Arabic device: the app starts in Arabic, mirrored.
  const arContext = await browser.newContext({ locale: 'ar-EG', viewport: { width: 1000, height: 800 } });
  const arPage = await arContext.newPage();
  const ar = LOCALES.ar;

  await arPage.goto(URL);
  await arPage.getByText(ar['protection.device.title'], { exact: true }).click();
  same(await html(arPage), { lang: 'ar', dir: 'rtl' }, `${name}: an Arabic device starts in Arabic, right to left`);
  await shoot(arPage, `${name}-setup-ar`);
  await arPage.getByRole('button', { name: ar['setup.create'] }).click();

  const add = arPage.getByRole('button', { name: ar['sidebar.addContact'] });

  await add.waitFor();

  const box = await add.boundingBox();

  check(box.x > 500, `${name}: Arabic: the contacts are on the right (${Math.round(box.x)})`);
  await shoot(arPage, `${name}-messenger-ar`);
  await arPage.getByRole('button', { name: ar['sidebar.settings'] }).click();

  const flips = await arPage.evaluate(() => [...document.querySelectorAll('[role="dialog"] svg')]
    .map(svg => getComputedStyle(svg).transform)
    .filter(transform => transform.startsWith('matrix(-1')).length);

  check(flips === 1, `${name}: Arabic: the profile row's arrow points left (${flips} turned round)`);
  await shoot(arPage, `${name}-settings-desktop-ar`);
  await arContext.close();

  // A phone.
  if (SHOTS && type !== firefox) {
    const phone = await browser.newContext({ ...devices[type === webkit ? 'iPhone 13' : 'Pixel 7'], locale: 'ru-RU' });
    const phonePage = await phone.newPage();

    await phonePage.goto(URL);
    await phonePage.getByText('Без защиты', { exact: true }).click();
    await shoot(phonePage, `${name}-setup-phone-ru`);
    await phonePage.getByRole('button', { name: 'Создать учётную запись' }).click();
    await phonePage.getByRole('button', { name: 'Настройки' }).click();
    await phonePage.getByRole('heading', { name: 'Настройки' }).waitFor();
    await shoot(phonePage, `${name}-settings-phone-ru`);
  }

  await browser.close();
};

await engine();

for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
  await run(type, name);
}

log(failures.length ? `${failures.length} failed:\n  ${failures.join('\n  ')}` : 'All passed.');
process.exit(failures.length ? 1 : 0);

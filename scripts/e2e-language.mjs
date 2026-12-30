// The app's languages. First, in one page, the engine: texts with {placeholders} and plural forms (English, Russian,
// Japanese, Arabic), numbers written the language's way, English for a text a language lacks, a missing value left
// visible, the device's language picked from the browser's list, and a language's file loaded only when chosen.
// Then in Chromium, Firefox and WebKit: the setup screen in the device's language and its language window (only
// English and the device's language on the device; another downloaded when chosen, shown at once without a reload),
// kept after one, <html lang>, the Settings dialog's own window, a failed download, offline, removing a language, back
// to the device's language, a window, its typed text and scroll kept through switches, every language in Settings on
// a phone-sized window (its text, <html dir>, nothing wider than the screen), an Arabic device mirrored (contacts on
// the right, arrows turned round), and in Chromium a change of the browser's languages followed while following the
// device.
//   npm run e2e -- language [--shots=folder]
import { readdirSync, readFileSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { SHOTS } from './lib/shots.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

// Every language file, by code, to know what each should show.
const LOCALES = Object.fromEntries(readdirSync(new URL('../src/locales/', import.meta.url))
  .filter(file => file.endsWith('.json'))
  .map(file => [
    file.slice(0, -5),
    JSON.parse(readFileSync(new URL(`../src/locales/${file}`, import.meta.url), 'utf8')),
  ]));
const RIGHT_TO_LEFT = ['ar'];

// The language whose texts a request is for (/web-rtc-chat/assets/ru-<hash>.js), or null.
const languageOf = (url) => {
  const code = new URL(url).pathname.match(/\/assets\/([\w-]+)-[\w-]{8}\.js$/)?.[1];

  return code in LOCALES ? code : null;
};

const { check, note, section } = report;

const same = (got, want, what) => check(
  JSON.stringify(got) === JSON.stringify(want),
  `${what}: ${JSON.stringify(got)}`,
);

// The engine, in a page of the app.
const engine = async () => {
  section('engine');

  const browser = await chromium.launch();
  const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
  const asked = [];

  page.on('request', (request) => {
    if (languageOf(request.url())) {
      asked.push(languageOf(request.url()));
    }
  });
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).waitFor();

  same(asked, [], 'no other language file is loaded for an English device');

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
  same(asked, ['ru'], 'Russian\'s file loaded once, when asked');

  await browser.close();
};

const html = page => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));

// The language window's groups: each title with its rows, a row as its names and ✓ (shown) or ⤓ (to download).
const groups = async (page) => {
  const sections = page.locator('[role="dialog"] section');

  // Its code comes a moment after the start's.
  await sections.first().waitFor();

  return sections.evaluateAll(all => all.map(section => [
    section.querySelector('h3').textContent,
    [...section.querySelectorAll('li')].map((row) => {
      const button = row.querySelector('button');
      const names = [...button.firstElementChild.children].map(span => span.textContent).join(' ');
      const mark = button.getAttribute('aria-current') ? ' ✓' : (button.lastElementChild.tagName === 'svg' ? ' ⤓' : '');

      return names + mark;
    }),
  ]));
};

// A language's row in the language window, found by its own name's language.
const languageRow = (page, code) => page.locator(`[role="dialog"] li button:has(span[lang="${code}"])`);

// The languages that can be removed: their own names.
const deletable = page => page.locator('[role="dialog"] li:has(> button + button) span[lang]')
  .allTextContents();

const shoot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const run = async (type, name) => {
  section(`${name}`);

  const browser = await type.launch();
  const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 1000, height: 800 } });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).waitFor();
  same(await html(page), { lang: 'en', dir: 'ltr' }, `${name}: an English device starts in English`);

  // The language window: on the setup screen, only English and the device's language are on this device.
  const asked = [];

  page.on('request', (request) => {
    if (languageOf(request.url())) {
      asked.push(languageOf(request.url()));
    }
  });
  await page.getByRole('button', { name: 'Language: English' }).click();
  same(
    await groups(page),
    [
      ['On this device', ['Same as device (English) ✓', 'English']],
      ['Download', [
        'العربية Arabic ⤓',
        'Azərbaycan Azerbaijani ⤓',
        'বাংলা Bangla ⤓',
        'Português (Brasil) Brazilian Portuguese ⤓',
        'Français French ⤓',
        'Deutsch German ⤓',
        'हिन्दी Hindi ⤓',
        'Italiano Italian ⤓',
        '日本語 Japanese ⤓',
        '한국어 Korean ⤓',
        'Polski Polish ⤓',
        'Русский Russian ⤓',
        '简体中文 Simplified Chinese ⤓',
        'Español Spanish ⤓',
        'Türkçe Turkish ⤓',
        'Українська Ukrainian ⤓',
      ]],
    ],
    `${name}: the setup screen's language window`,
  );
  await shoot(page, `${name}-languages-en`);

  // A language that isn't here is downloaded, then shown; the window stays open.
  await languageRow(page, 'ru').click();
  await page.getByRole('heading', { name: 'Язык' }).waitFor();
  same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: Russian downloaded and shown, no reload`);
  same(
    (await groups(page))[0],
    ['На этом устройстве', ['Как на устройстве (English)', 'English Английский', 'Русский ✓']],
    `${name}: Russian is on this device now`,
  );
  same(asked, ['ru'], `${name}: only Russian's file downloaded`);
  await page.getByRole('button', { name: 'Закрыть' }).click();

  // The setup screen itself is in Russian, and the choice is kept for after the setup.
  await page.getByText('Без защиты', { exact: true }).click();
  await page.getByRole('button', { name: 'Создать учётную запись' }).click();
  await page.getByRole('button', { name: 'Настройки' }).click();
  await page.getByRole('heading', { name: 'Настройки' }).waitFor();
  check(await page.getByRole('button', { name: 'Звонки' }).isVisible(), `${name}: Settings is in Russian`);
  check(
    await page.getByRole('button', { name: 'Язык Русский' }).isVisible(),
    `${name}: Settings names the language shown`,
  );
  await shoot(page, `${name}-settings-ru`);

  // Kept after a reload, before the first screen, and still on this device.
  await page.reload();
  await page.getByRole('button', { name: 'Настройки' }).waitFor();
  same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: Russian kept after a reload`);
  await page.getByRole('button', { name: 'Настройки' }).click();
  await page.getByRole('button', { name: 'Язык Русский' }).click();
  same(
    (await groups(page))[0][1],
    ['Как на устройстве (English)', 'English Английский', 'Русский ✓'],
    `${name}: Russian still on this device after a reload`,
  );

  // A download that fails: the row says so and the language stays; a second tap works. (WebKit's request hook
  // doesn't see a module being loaded, so it can't be made to fail there.)
  if (type !== webkit) {
    const isGerman = url => languageOf(url) === 'de';

    await page.route(isGerman, route => route.abort());
    await languageRow(page, 'de').click();
    await page.getByText('Не удалось скачать. Нажмите, чтобы повторить.').waitFor();
    same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: a failed download keeps the language shown`);
    await page.unroute(isGerman);
  }

  await languageRow(page, 'de').click();
  await page.getByRole('heading', { name: 'Sprache' }).waitFor();
  same(await html(page), { lang: 'de', dir: 'ltr' }, `${name}: tried again, German shown`);

  // Offline: what is on this device still switches; the rest waits for the internet.
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.getByText('Internet nötig').waitFor();
  check(await languageRow(page, 'fr').isDisabled(), `${name}: offline, a language to download can't be chosen`);
  await languageRow(page, 'ru').click();
  await page.getByRole('heading', { name: 'Язык' }).waitFor();
  same(await html(page), { lang: 'ru', dir: 'ltr' }, `${name}: offline, a language on this device switches`);
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));

  // Back to the device's language, then German removed (Russian, shown, can't be): it is to download again.
  same(await deletable(page), ['Deutsch'], `${name}: only a language not shown can be removed`);
  await page.getByRole('button', { name: 'Удалить «Немецкий» с этого устройства' }).click();
  same(
    (await groups(page)).map(([, rows]) => rows.filter(row => row.startsWith('Deutsch'))),
    [[], ['Deutsch Немецкий ⤓']],
    `${name}: German removed from this device`,
  );
  await page.getByRole('button', { name: /^Как на устройстве/ }).click();
  await page.getByRole('heading', { name: 'Language' }).waitFor();
  same(await html(page), { lang: 'en', dir: 'ltr' }, `${name}: back to the device's language`);
  await page.getByRole('button', { name: 'Remove Russian from this device' }).click();
  // The list of languages on this device is saved a moment later.
  await page.waitForFunction(async () => {
    const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');

    return !(await kv.get('languages'))?.includes('ru');
  });
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Language English' }).click();
  same(
    (await groups(page))[0][1],
    ['Same as device (English) ✓', 'English'],
    `${name}: the device's language kept, the removed ones gone after a reload`,
  );

  // Nothing on screen is lost when the language changes: a window, what was typed in it, where it was scrolled. The
  // window is made short enough to scroll in every language.
  await page.setViewportSize({ width: 1000, height: 500 });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /^Profile info/ }).click();
  await page.getByRole('textbox', { name: 'Description' }).fill('Typed, not saved yet');
  await page.locator('[role="dialog"] > div > div:last-child').evaluate((body) => {
    body.scrollTop = 120;
  });

  const before = await page.locator('[role="dialog"] > div > div:last-child').evaluate(body => body.scrollTop);

  for (const code of ['ar', 'ru', 'en']) {
    await page.evaluate(async (language) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

      await store.dispatch(setLanguage(language));
    }, code);
    await page.getByRole('heading', { name: LOCALES[code]['profile.title'] }).waitFor();
  }

  same(
    [
      await page.getByRole('textbox', { name: 'Description' }).inputValue(),
      await page.locator('[role="dialog"] > div > div:last-child').evaluate(body => body.scrollTop),
    ],
    ['Typed, not saved yet', before],
    `${name}: the window, its text and its scroll kept through Arabic, Russian and English`,
  );
  check(before === 120, `${name}: the window was scrolled (${before})`);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.setViewportSize({ width: 1000, height: 800 });

  // A Russian device starts in Russian.
  const ruContext = await browser.newContext({ locale: 'ru-RU' });
  const ruPage = await ruContext.newPage();

  await ruPage.goto(APP_URL);
  await ruPage.getByRole('button', { name: 'Язык: Русский' }).click();
  same(await html(ruPage), { lang: 'ru', dir: 'ltr' }, `${name}: a Russian device starts in Russian`);
  same(
    (await groups(ruPage))[0],
    ['На этом устройстве', ['Как на устройстве (Русский) ✓', 'English Английский', 'Русский']],
    `${name}: a Russian device has Russian downloaded, and "same as device" names it`,
  );

  if (type === chromium) {
    // The browser's languages change while following the device.
    await ruPage.evaluate(() => {
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US'], configurable: true });
      window.dispatchEvent(new Event('languagechange'));
    });
    await ruPage.getByRole('heading', { name: 'Language' }).waitFor();
    same(await html(ruPage), { lang: 'en', dir: 'ltr' }, `${name}: a change of the browser's languages is followed`);
  }

  // Every language, chosen in Settings on a phone-sized window: its own text, <html lang dir>, and nothing wider
  // than the screen (long words pushing the layout out).
  const small = await browser.newContext({ locale: 'en-GB', viewport: { width: 360, height: 740 } });
  const smallPage = await small.newPage();

  await smallPage.goto(APP_URL);
  await createIdentity(smallPage);
  await smallPage.getByRole('button', { name: 'Settings' }).click();

  let smallLanguage = 'en';

  for (const code of Object.keys(LOCALES).filter(code => code !== 'en')) {
    // By the whole of its label: another one may begin with it ("Sprache als Text").
    await smallPage.getByRole('button')
      .filter({ has: smallPage.getByText(LOCALES[smallLanguage]['language.label'], { exact: true }) })
      .click();
    await languageRow(smallPage, code).click();
    await smallPage.getByRole('heading', { name: LOCALES[code]['language.label'], exact: true }).waitFor();
    check(
      await smallPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `${name}: ${code}'s language window fits a phone`,
    );
    await shoot(smallPage, `${name}-languages-${code}`);
    await smallPage.getByRole('button', { name: LOCALES[code]['common.back'] }).click();
    await smallPage.getByRole('heading', { name: LOCALES[code]['settings.title'], exact: true }).waitFor();
    smallLanguage = code;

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

  await arPage.goto(APP_URL);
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
  await arPage.getByRole('dialog', { name: ar['settings.title'] }).waitFor();

  const flips = await arPage.evaluate(() => [...document.querySelectorAll('[role="dialog"] svg')]
    .map(svg => getComputedStyle(svg).transform)
    .filter(transform => transform.startsWith('matrix(-1')).length);

  check(
    flips === 13,
    `${name}: Arabic: every row's arrow points left (${flips} of 13 turned round)`,
  );
  await shoot(arPage, `${name}-settings-desktop-ar`);
  await arContext.close();

  // A phone.
  if (SHOTS && type !== firefox) {
    const phone = await browser.newContext({ ...devices[type === webkit ? 'iPhone 13' : 'Pixel 7'], locale: 'ru-RU' });
    const phonePage = await phone.newPage();

    await phonePage.goto(APP_URL);
    await phonePage.getByText('Без защиты', { exact: true }).click();
    await shoot(phonePage, `${name}-setup-phone-ru`);
    await phonePage.getByRole('button', { name: 'Создать учётную запись' }).click();
    await phonePage.getByRole('button', { name: 'Настройки' }).click();
    await phonePage.getByRole('heading', { name: 'Настройки' }).waitFor();
    await shoot(phonePage, `${name}-settings-phone-ru`);
  }

  await browser.close();
};

await runParts({
  engine,
  'window chromium': () => run(chromium, 'Chromium'),
  'window firefox': () => run(firefox, 'Firefox'),
  'window webkit': () => run(webkit, 'WebKit'),
});

// Times, dates and numbers. First, in a page of the app in Chromium, Firefox and WebKit, the engine: patterns read
// (letters, quoted text), checked and written without the year, a month next to a day in the form its language needs
// ("9 февраля"), each ready-made choice, the device's own region (en-GB vs en-US), digits (Arabic, Bengali, Hindi),
// sizes and durations, day labels, and Azerbaijani, whose Intl words Chrome lacks (its file's are used then, part by
// part). Then the Formats window in Settings: each choice named by what it writes, a custom pattern (its errors, its
// sample, its pieces tapped, kept after a reload), a chat's times and day labels following a change at once, Digits
// only for a language with its own, and the phone field's countries named in the app's language. The clock is set to
// Monday 9 February 2026, 13:05. It reaches into the app's modules, which only the dev server serves, so run it
// against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-formats.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { report } from './report.mjs';
import { blockWorldTime } from './worldTime.mjs';

const SHOTS = process.argv[2];
const NOW = new Date(2026, 1, 9, 13, 5);

const { check, finish, note, section } = report;

// Compared without the invisible marks and the kinds of space Intl puts in (no-break, narrow, direction marks).
const plain = value => JSON.stringify(value).replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f\u061c]/g, '');

const same = (got, want, what) => check(
  plain(got) === plain(want),
  `${what}: ${plain(got)}${plain(got) === plain(want) ? '' : ` (wanted ${plain(want)})`}`,
);

const shoot = async (page, name) => {
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// The engine in one page: what each case writes.
const engine = async (type, name) => {
  const browser = await type.launch();
  // Without the app's worker, which Firefox and WebKit let make requests past the test's (see worldTime.mjs).
  const page = await (await browser.newContext({
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    serviceWorkers: 'block',
  })).newPage();

  // The app goes by the page's clock only while no service tells it the world's time.
  await blockWorldTime(page);
  await page.clock.setFixedTime(NOW);
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).waitFor();

  const got = await page.evaluate(async () => {
    const { readPattern } = await import('/web-rtc-chat/src/core/format/readPattern.ts');
    const { checkPattern } = await import('/web-rtc-chat/src/core/format/checkPattern.ts');
    const { withoutYear } = await import('/web-rtc-chat/src/core/format/withoutYear.ts');
    const { makeFormat } = await import('/web-rtc-chat/src/core/format/makeFormat.ts');
    const { formatLocale } = await import('/web-rtc-chat/src/core/format/formatLocale.ts');
    const { DEFAULT_FORMATS } = await import('/web-rtc-chat/src/core/format/config.ts');
    const { languageName } = await import('/web-rtc-chat/src/core/i18n/languageName.ts');
    const { countryOptions } = await import('/web-rtc-chat/src/core/profile/phone/countryOptions.ts');
    const { loadLanguage } = await import('/web-rtc-chat/src/core/i18n/loadLanguage.ts');
    const { intlFallback } = await import('/web-rtc-chat/src/core/i18n/intlFallback.ts');
    const at = new Date(2026, 1, 9, 13, 5).getTime();

    await loadLanguage('az');

    const day = 24 * 60 * 60 * 1000;
    const today = new Date(2026, 1, 9).getTime();

    const as = (language, change = {}) => makeFormat(language, { ...DEFAULT_FORMATS, ...change });

    const custom = (language, datePattern) => as(language, { date: 4, datePattern });

    const shape = parts => parts.map(part => ('text' in part ? `"${part.text}"` : part.token)).join(' ');

    return {
      read: ['DD.MM.YYYY', '\'at\' HH:mm', 'h \'o\'\'clock\' a', 'D MMMM'].map(p => shape(readPattern(p))),
      checks: [
        ['MM.YYYY', false],
        ['DD.YYYY', false],
        ['DD.MM', false],
        ['mm', true],
        ['HH', true],
        ['h:mm a', true],
        ['D'.repeat(25), false],
        ['H'.repeat(13), true],
        ['\'at\' HH:mm', true],
        ['HH:mm ss', true],
        ['and HH:mm', true],
        ['DD.MM.DD', false],
        ['HH:mm h', true],
        ['DD.MM HH:mm', false],
        ['EEEE, DD. MMMM YYYY', false],
        ['hh:mm a', true],
      ].map(([p, isTime]) => checkPattern(p, isTime)),
      noYear: ['DD.MM.YYYY', 'MMMM D, YYYY', 'YYYY-MM-DD', 'D MMMM YY'].map(p => shape(withoutYear(readPattern(p)))),
      nextToDay: ['ru', 'uk', 'pl'].map(l => [custom(l, 'D MMMM YYYY').date(at, true), custom(l, 'MMMM YYYY')
        .date(at, true)]),
      japanese: custom('ja', 'D MMMM').date(at, true),
      times: [0, 1, 2, 3].map(time => as('en', { time }).time(at)),
      custom: [as('en', { time: 4, timePattern: '\'at\' H.mm' }).time(at), custom('en', 'EEEE, D. MMM YY')
        .date(at, true)],
      dates: [0, 1, 2, 3].map(date => as('en', { date }).date(at, true)),
      region: [['en', 'en-GB'], ['en', 'en-US'], ['ru', 'en-GB'], ['zh-Hans', 'zh-TW'], ['pt-BR', 'pt-PT']]
        .map(([language, device]) => formatLocale(language, device)),
      usDate: makeFormat('en', DEFAULT_FORMATS).date(at, true),
      digits: ['ar', 'bn', 'hi'].map(l => [1, 2].map(digits => as(l, { digits }).time(at))),
      sizes: [
        as('ru').bytes(1536 * 1024),
        as('en').bytes(512),
        as('de').bytes(3 * 1024 ** 3),
        as('ar', { digits: 2 }).bytes(1536),
      ],
      durations: [as('en').duration(75000), as('ar', { digits: 2 }).duration(605000)],
      days: [0, 1, 3, 30, 400].map(ago => as('en').day(at - ago * day, today)),
      capital: custom('ru', 'EEEE, D MMMM').day(at - 30 * day, today),
      az: {
        fallback: Object.entries(intlFallback('az')).filter(([, words]) => words).map(([part]) => part),
        date: as('az').date(at, true),
        time: as('az', { time: 0 }).time(at),
        weekday: as('az', { date: 4, datePattern: 'EEE, D MMM' }).date(at, false),
        days: [0, 1, 3].map(ago => as('az').day(at - ago * day, today)),
        number: as('az').number(1234.5),
        language: languageName('ru', 'az'),
        country: countryOptions('az').find(option => option.code === 'DE').name,
      },
      german: countryOptions('de').find(option => option.code === 'DE').name,
    };
  });

  // As Token numbers: 0 Year4, 2 MonthLong, 4 Month2, 6 Day2, 7 Day, 10 Hour24Padded, 13 Hour12, 14 Minute,
  // 15 DayPeriod.
  same(
    got.read,
    ['6 "." 4 "." 0', '"at " 10 ":" 14', '13 " o\'clock " 15', '7 " " 2'],
    `${name}: patterns read`,
  );
  same(
    got.checks,
    [
      'formats.needsDay',
      'formats.needsMonth',
      null,
      'formats.needsHour',
      'formats.needsMinutes',
      null,
      'formats.tooLong',
      'formats.tooLong',
      'formats.onlyLetters',
      'formats.onlyLetters',
      'formats.onlyLetters',
      'formats.once',
      'formats.once',
      'formats.onlyLetters',
      null,
      null,
    ],
    `${name}: patterns checked`,
  );
  same(got.noYear, ['6 "." 4', '2 " " 7', '4 "-" 6', '7 " " 2'], `${name}: the year left out with its separator`);
  same(
    got.nextToDay,
    [['9 февраля 2026', 'февраль 2026'], ['9 лютого 2026', 'лютий 2026'], ['9 lutego 2026', 'luty 2026']],
    `${name}: a month next to a day in its form`,
  );
  same(got.japanese, '9 2月', `${name}: Japanese: the month's own name where the form is a bare number`);
  same(got.times, ['13:05', '13:05', '1:05 pm', '01:05 pm'], `${name}: the time choices (en-GB device)`);
  same(got.custom, ['at 13.05', 'Monday, 9. Feb 26'], `${name}: custom patterns`);
  same(
    got.dates,
    ['9 February 2026', '9 February 2026', 'February 9, 2026', '2026 February 9'],
    `${name}: the date choices`,
  );
  same(
    got.region,
    ['en-GB', 'en-US', 'ru', 'zh-Hans', 'pt-PT'],
    `${name}: the device's region used for its language`,
  );
  same(got.digits, [['13:05', '١٣:٠٥'], ['13:05', '১৩:০৫'], ['13:05', '१३:०५']], `${name}: digits (en-GB: 24 hours)`);
  same(got.sizes, ['1,5 МБ', '512 byte', '3 GB', '١٫٥ كيلوبايت'], `${name}: sizes`);
  same(got.durations, ['1:15', '١٠:٠٥'], `${name}: durations`);
  same(
    got.days,
    ['Today', 'Yesterday', 'Friday', '10 January', '5 January 2025'],
    `${name}: day labels`,
  );
  same(got.capital, 'Суббота, 10 января', `${name}: a day label starts with a capital`);
  same(
    got.az,
    {
      fallback: name === 'Chromium' ? ['dates', 'numbers', 'languages', 'regions'] : [],
      date: '9 fevral 2026',
      time: '13:05',
      weekday: 'B.E., 9 fev',
      days: ['Bu gün', 'Dünən', 'Cümə'],
      number: '1.234,5',
      language: 'Rus',
      country: 'Almaniya',
    },
    `${name}: Azerbaijani words, numbers and names`,
  );
  same(got.german, 'Deutschland', `${name}: countries named in the app's language`);
  await browser.close();
};

// The Formats window and a chat following it.
const run = async (type, name) => {
  section(`${name}`);

  const browser = await type.launch();
  const context = await browser.newContext({
    locale: 'en-US',
    timezoneId: 'Europe/London',
    viewport: { width: 1000, height: 800 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await blockWorldTime(page);
  await page.clock.install({ time: NOW });
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();

  // A chat with messages on several days, open beside Settings.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { messagesLoaded } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    store.dispatch(manual.connected([]));
    // A message's time is when it came: they are put in the chat as a page read from saved data would be.
    store.dispatch(messagesLoaded({
      key: 'manual',
      messages: [['last year', now - 400 * day], ['last month', now - 30 * day], ['today', now - 60000]]
        .map(([text, at], i) => ({ kind: 0, id: `p.t${i}`, from: 'peer', text, at })),
      gaps: [],
    }));
  });
  await page.getByText('last year', { exact: true }).waitFor();

  const chat = () => page.evaluate(() => ({
    days: [...document.querySelectorAll('div')].filter(d => d.className.includes('day')).map(d => d.textContent),
    // Each bubble also keeps a hidden copy of its time, to leave room for it.
    times: [...document.querySelectorAll('time')]
      .filter(time => !time.closest('[aria-hidden="true"]'))
      .map(time => time.textContent),
  }));

  same(
    await chat(),
    { days: ['January 5, 2025', 'January 10', 'Today'], times: ['1:05 PM', '1:05 PM', '1:04 PM'] },
    `${name}: a chat, as an en-US device writes`,
  );

  // An English message reads left to right in the Arabic app too (its "!" or "?" at the end).
  for (const code of ['ar', 'en']) {
    await page.evaluate(async (language) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

      await store.dispatch(setLanguage(language));
    }, code);
    await page.waitForFunction(language => document.documentElement.lang === language, code);
    check(
      await page.getByText('last year', { exact: true }).evaluate((text) => {
        // Where its first and last letters are drawn: "l" left of "r".
        const range = document.createRange();

        const x = (at) => {
          range.setStart(text.firstChild, at);
          range.setEnd(text.firstChild, at + 1);

          return range.getBoundingClientRect().x;
        };

        return text.matches(':dir(ltr)') && x(0) < x(text.textContent.length - 1);
      }),
      `${name}: an English message reads left to right (app in ${code})`,
    );
  }

  // The window: each choice named by what it writes.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Formats February 9 · 1:05 PM' }).click();

  const labels = legend => page.locator('fieldset', { has: page.locator('legend', { hasText: legend }) })
    .locator('label').allTextContents();

  same(
    await labels('Time'),
    ['Automatic (1:05 PM)', '13:05', '1:05 PM', '01:05 PM', 'Custom…'],
    `${name}: the time choices`,
  );
  same(
    await labels('Date'),
    ['Automatic (February 9, 2026)', '9 February 2026', 'February 9, 2026', '2026 February 9', 'Custom…'],
    `${name}: the date choices`,
  );
  check(!await page.getByText('Digits', { exact: true }).isVisible(), `${name}: no Digits choice for English`);
  await shoot(page, `${name}-formats`);

  // 24 hours and day-month-year: the chat follows at once.
  await page.getByLabel('13:05').check();
  await page.getByLabel('9 February 2026').check();
  same(
    await chat(),
    { days: ['5 January 2025', '10 January', 'Today'], times: ['13:05', '13:05', '13:04'] },
    `${name}: the chat follows the choices at once`,
  );

  // A custom date: it starts from the last one (at first DD.MM.YYYY); wrong ones say why and change nothing; a right
  // one is used at once.
  await page.getByLabel('Custom…').nth(1).check();
  same((await chat()).days[0], '05.01.2025', `${name}: Custom starts from the last pattern`);

  const field = page.getByRole('textbox', { name: 'Pattern' });

  await field.fill('MMMM YYYY');
  await page.getByText('A date needs its day: D or DD.').waitFor();
  same((await chat()).days[0], '05.01.2025', `${name}: a wrong pattern changes nothing`);
  await field.fill('DD.MM.YYYY \'and more\'');
  await page.getByText('Use only the letters below, spaces and . , : - /').waitFor();
  await field.fill('DD.MM.DD');
  await page.getByText('Each part (day, month, hour…) can be used only once.').waitFor();
  same((await chat()).days[0], '05.01.2025', `${name}: words and repeats are refused`);
  await field.fill('D'.repeat(30));
  same((await field.inputValue()).length, 24, `${name}: no more than 24 letters can be typed`);

  // Put together by tapping its pieces: each goes where the cursor is, and a focused field keeps its focus (a
  // phone's keyboard stays open).
  await field.fill('');

  for (const piece of ['EEEE Monday', ',', 'Space', 'D 9', '.', 'Space', 'YYYY 2026']) {
    await page.getByRole('button', { name: piece, exact: true }).click();
  }

  same(await field.inputValue(), 'EEEE, D. YYYY', `${name}: pieces tapped in order`);
  await field.focus();
  await field.evaluate(input => input.setSelectionRange(9, 9));
  await page.getByRole('button', { name: 'MMMM February', exact: true }).click();
  await page.getByRole('button', { name: 'Space', exact: true }).click();
  same(
    [await field.inputValue(), await field.evaluate(input => [document.activeElement === input, input.selectionStart])],
    ['EEEE, D. MMMM YYYY', [true, 14]],
    `${name}: a piece goes where the cursor is, and the field stays focused`,
  );
  await page.getByText('Now: Monday, 9. February 2026').waitFor();
  same(
    (await chat()).days,
    ['Sunday, 5. January 2025', 'Saturday, 10. January', 'Today'],
    `${name}: a custom date, without the year this year`,
  );
  await shoot(page, `${name}-formats-custom`);

  // Kept after a reload.
  await page.reload();
  await page.getByText('last year', { exact: true }).waitFor({ state: 'detached' }).catch(() => undefined);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Formats/ }).click();
  same(
    [
      await page.getByLabel('13:05').isChecked(),
      await page.getByLabel('Custom…').nth(1).isChecked(),
      await page.getByRole('textbox', { name: 'Pattern' }).inputValue(),
    ],
    [true, true, 'EEEE, D. MMMM YYYY'],
    `${name}: the choices kept after a reload`,
  );

  // Arabic: a Digits choice, and numbers follow it.
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

    await store.dispatch(setLanguage('ar'));
  });
  await page.getByRole('heading', { name: 'التنسيقات' }).waitFor();

  same(
    (await labels('الأرقام')).map(label => (label.startsWith('تلقائي (') ? 'تلقائي' : label)),
    ['تلقائي', '0123456789', '٠١٢٣٤٥٦٧٨٩'],
    `${name}: Arabic digits' choices`,
  );
  await page.getByLabel('٠١٢٣٤٥٦٧٨٩', { exact: true }).check();
  same(
    await page.getByLabel('١٣:٠٥').isChecked(),
    true,
    `${name}: Arabic digits in the time choices`,
  );
  await shoot(page, `${name}-formats-ar`);
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');
    const { formatsChosen } = await import('/web-rtc-chat/src/store/settings/settingsSlice.ts');

    store.dispatch(formatsChosen({ digits: 0 }));
    await store.dispatch(setLanguage('de'));
  });

  // German: the phone field's country (guessed from the time zone, London's) is named in German.
  await page.getByRole('heading', { name: 'Formate' }).waitFor();
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: /^Profil/ }).click();
  check(
    await page.getByRole('button', { name: 'Land: Vereinigtes Königreich' }).isVisible(),
    `${name}: the guessed country named in German`,
  );
  await browser.close();
};

// The device taken to another time zone while the app is open (only Chromium's tools can do that): once the app is
// looked at again, times and day labels are those of the new place.
const travel = async () => {
  section('Another time zone');

  const browser = await chromium.launch();
  const context = await browser.newContext({ locale: 'en-GB', serviceWorkers: 'block' });
  const page = await context.newPage();
  const tools = await context.newCDPSession(page);

  const goTo = async (timezoneId) => {
    await tools.send('Emulation.setTimezoneOverride', { timezoneId });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  };

  await blockWorldTime(page);
  await goTo('America/New_York');
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { messagesLoaded } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');

    store.dispatch(manual.connected([]));
    // One day in New York, two in Tokyo.
    store.dispatch(messagesLoaded({
      key: 'manual',
      messages: [Date.UTC(2020, 5, 10, 14, 30), Date.UTC(2020, 5, 10, 15, 30)]
        .map((at, i) => ({ kind: 0, id: `p.z${i}`, from: 'peer', text: `zone ${i}`, at })),
      gaps: [],
    }));
  });
  await page.getByText('zone 1', { exact: true }).waitFor();

  const shown = () => page.evaluate(() => [
    [...document.querySelectorAll('section > div > button')].map(label => label.textContent),
    [...document.querySelectorAll('time')].filter(time => !time.closest('[aria-hidden="true"]'))
      .map(time => time.textContent),
  ]);

  same(await shown(), [['10 June 2020'], ['10:30', '11:30']], 'Times and days in New York');
  await goTo('Asia/Tokyo');
  same(await shown(), [['10 June 2020', '11 June 2020'], ['23:30', '0:30']], 'Times and days in Tokyo, once back');
  await browser.close();
};

for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
  section(`engine: ${name}`);
  await engine(type, name);
}

for (const [type, name] of [[chromium, 'Chromium'], [firefox, 'Firefox'], [webkit, 'WebKit']]) {
  await run(type, name);
}

await travel();

finish();

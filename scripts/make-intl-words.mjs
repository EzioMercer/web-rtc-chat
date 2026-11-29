// Writes the Intl words a language needs where a browser lacks them, into that language's file
// (src/locales/<code>.json, as "@intl"), and every language's own name into src/core/i18n/ownNames.ts. Run it after
// adding a language or updating the browsers: node scripts/make-intl-words.mjs
//
// Some browsers say they support a language but carry none of its Intl data: Chrome and Edge ship only the languages
// of their own menus, so for Azerbaijani they write "M01" for January, numbers and "yesterday" the English way, "fr"
// for French and English country names. The words come from Node's Intl, which has all of CLDR (the data Firefox and
// Safari use). Which languages need them is checked in Chromium, Firefox and WebKit, part by part, the same way the
// app checks the browser it runs in (src/core/i18n/intlFallback.ts): a part is lacking when the browser writes it as
// English does, or as a bare code, while CLDR writes it otherwise.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getCountries } from 'libphonenumber-js/mobile';
import { chromium, firefox, webkit } from 'playwright';

const FOLDER = 'src/locales';
const OWN_NAMES = 'src/core/i18n/ownNames.ts';
const KEY = '@intl';
const ENGLISH = 'en';
const CODES = readdirSync(FOLDER).filter(file => file.endsWith('.json')).map(file => file.slice(0, -5)).sort();
const REGIONS = getCountries().sort();

// The probes, the same as intlFallback.ts': January, a big number, French, Germany. Run here (CLDR) and in each
// browser (sent to the page, so it can't use anything around it).
const probes = codes => codes.map((language) => {
  const run = (make) => {
    try {
      return make();
    } catch {
      return '';
    }
  };

  return {
    dates: run(() => new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(0)),
    numbers: run(() => new Intl.NumberFormat(language).format(1234567.5)),
    languages: run(() => new Intl.DisplayNames([language], { type: 'language' }).of('fr')),
    regions: run(() => new Intl.DisplayNames([language], { type: 'region' }).of('DE')),
  };
});

// What a browser writes when it lacks a part: English, or a bare code.
const RAW = { dates: /^M\d+$/, numbers: null, languages: /^fr$/, regions: /^DE$/ };

const lacks = (part, got, english, cldr, cldrEnglish) => got !== cldr
  && cldr !== cldrEnglish
  && (got === english || (RAW[part]?.test(got) ?? false));

// --- The words, from Node's Intl (CLDR).

const UTC = { timeZone: 'UTC', calendar: 'gregory' };

// 9 February 2026 and the days around it: 8 February 2026 is a Sunday.
const monthDay = month => Date.UTC(2026, month, 9);

const sunday = day => Date.UTC(2026, 1, 8 + day);

const partOf = (format, at, type) => format.formatToParts(at).find(part => part.type === type)?.value ?? '';

const months = (language, style) => Array.from(
  { length: 12 },
  (_, month) => new Intl.DateTimeFormat(language, { ...UTC, month: style }).format(monthDay(month)),
);

const monthsWithDay = (language, style) => {
  const format = new Intl.DateTimeFormat(language, { ...UTC, month: style, day: 'numeric' });

  return Array.from({ length: 12 }, (_, month) => partOf(format, monthDay(month), 'month'));
};

const weekdays = (language, style) => Array.from(
  { length: 7 },
  (_, day) => new Intl.DateTimeFormat(language, { ...UTC, weekday: style }).format(sunday(day)),
);

// Intl's parts as one of our patterns (src/core/format/readPattern.ts), text in quotes where it has letters.
const TOKENS = {
  day: value => ({ 1: 'D', 2: 'DD' })[value.length],
  month: () => 'MMMM',
  year: () => 'YYYY',
  hour: value => ({ 1: 'h', 2: 'hh' })[value.length],
  minute: () => 'mm',
  dayPeriod: () => 'a',
};

const asPattern = (parts, h23) => parts.map(({ type, value }) => {
  if (type === 'literal') {
    return /\p{L}|'/u.test(value) ? `'${value.replaceAll('\'', '\'\'')}'` : value;
  }

  const token = TOKENS[type]?.(value);

  if (!token) {
    throw new Error(`no pattern letter for ${type}`);
  }

  return h23 && type === 'hour' ? token.toUpperCase() : token;
}).join('');

// 01:05 and 13:05 on 9 February 2026: a padded hour shows as "01".
const timePattern = (language, hourCycle) => asPattern(
  new Intl.DateTimeFormat(language, { ...UTC, hour: 'numeric', minute: '2-digit', hourCycle })
    .formatToParts(Date.UTC(2026, 1, 9, 1, 5)),
  hourCycle === 'h23',
);

const NUMBER_SAMPLES = [
  [1234567.5, {}],
  [1.5, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }],
  [512, { style: 'unit', unit: 'byte' }],
];

const numberSamples = language => NUMBER_SAMPLES
  .map(([value, options]) => new Intl.NumberFormat(language, options).format(value)).join(' | ');

const words = (language, numbersLike) => {
  const dayPeriods = new Intl.DateTimeFormat(language, { ...UTC, hour: 'numeric', hourCycle: 'h12' });
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const languageNames = new Intl.DisplayNames([language], { type: 'language' });
  const regionNames = new Intl.DisplayNames([language], { type: 'region', fallback: 'code' });
  const long = months(language, 'long');
  const longWithDay = monthsWithDay(language, 'long');
  const short = months(language, 'short');
  const shortWithDay = monthsWithDay(language, 'short');

  return {
    numbers: numbersLike,
    months: long,
    // Only where the form next to a day differs ("февраля" beside "февраль").
    ...(longWithDay.join() === long.join() ? {} : { monthsWithDay: longWithDay }),
    monthsShort: short,
    ...(shortWithDay.join() === short.join() ? {} : { monthsShortWithDay: shortWithDay }),
    weekdays: weekdays(language, 'long'),
    weekdaysShort: weekdays(language, 'short'),
    dayPeriods: [Date.UTC(2026, 1, 9, 1), Date.UTC(2026, 1, 9, 13)].map(at => partOf(dayPeriods, at, 'dayPeriod')),
    today: relative.format(0, 'day'),
    yesterday: relative.format(-1, 'day'),
    date: asPattern(
      new Intl.DateTimeFormat(language, { ...UTC, day: 'numeric', month: 'long', year: 'numeric' })
        .formatToParts(monthDay(1)),
    ),
    time24: timePattern(language, 'h23'),
    time12: timePattern(language, 'h12'),
    languages: Object.fromEntries(CODES.map(code => [code, languageNames.of(code)])),
    regions: Object.fromEntries(REGIONS.map(code => [code, regionNames.of(code)])),
  };
};

// --- Which languages lack what, in which browser.

const [cldrEnglish, ...cldrProbes] = probes([ENGLISH, ...CODES]);
const cldr = Object.fromEntries(CODES.map((code, i) => [code, cldrProbes[i]]));
const lacking = new Map();

for (const type of [chromium, firefox, webkit]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  const [english, ...got] = await page.evaluate(probes, [ENGLISH, ...CODES]);

  await browser.close();
  CODES.forEach((code, i) => {
    const parts = Object.keys(RAW)
      .filter(part => lacks(part, got[i][part], english[part], cldr[code][part], cldrEnglish[part]));

    if (parts.length) {
      lacking.set(code, [...(lacking.get(code) ?? []), `${type.name()}: ${parts.join(', ')}`]);
    }
  });
}

// A language whose numbers are written the same way (and that no browser lacks): Intl writes them for it.
const numbersLike = (language) => {
  const samples = numberSamples(language);
  const like = CODES.find(code => !lacking.has(code) && numberSamples(code) === samples);

  if (!like) {
    throw new Error(`${language}: no language writes numbers the same way (${samples})`);
  }

  return like;
};

for (const code of CODES) {
  const path = `${FOLDER}/${code}.json`;
  const file = JSON.parse(readFileSync(path, 'utf8'));

  delete file[KEY];

  if (lacking.has(code)) {
    file[KEY] = words(code, numbersLike(code));
  }

  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
}

const ownName = code => new Intl.DisplayNames([code], { type: 'language' }).of(code);

const ownNames = CODES.map(code => `  '${code}': '${ownName(code)}',`);

writeFileSync(OWN_NAMES, `\
// Each of the app's languages named in itself ("Deutsch"), the same in every browser: Chrome lacks some (see
// scripts/make-intl-words.mjs, which writes this file).
export const OWN_NAMES: Record<string, string> = {
${ownNames.join('\n')}
};
`);

for (const [code, browsers] of lacking) {
  console.log(`${code}: words written, lacking in ${browsers.join('; ')}`);
}

console.log(`${OWN_NAMES}: ${CODES.length} languages`);

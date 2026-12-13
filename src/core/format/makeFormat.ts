import { DateFormat, Digits, type Formats, TimeFormat, WeekStart } from '../settings/types.ts';
import { capitalize } from '../../utils/capitalize.ts';
import { startOfDay } from '../../utils/startOfDay.ts';
import { intlFallback } from '../i18n/intlFallback.ts';
import { DATE_PATTERNS, NATIVE_DIGITS, TIME_PATTERNS } from './config.ts';
import { formatLocale } from './formatLocale.ts';
import { firstWeekday } from './firstWeekday.ts';
import { formatPattern } from './formatPattern.ts';
import { readPattern } from './readPattern.ts';
import type { Format, PatternPart } from './types.ts';
import { withoutYear } from './withoutYear.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

// The days before today that are named by their weekday; older ones get a date.
const WEEKDAY_DAYS = 6;

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];

const WEEKDAY = readPattern('EEEE');
const WEEKDAY_SHORT = readPattern('EEE');

// A Sunday, to name the weekdays from (at noon: no clock change moves it to another day).
const SUNDAY = new Date(2000, 0, 2, 12).getTime();

// The device's own clock, 12 or 24 hours, from the browser's language and region (Safari also follows the system's
// switch).
const deviceHourCycle = () => new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;

// The digits to write numbers with, or undefined for the language's usual ones.
const numberingSystemOf = (language: string, digits: Digits) => {
  if (digits === Digits.Latin) {
    return 'latn';
  }

  return digits === Digits.Native ? NATIVE_DIGITS[language] : undefined;
};

// How this device writes numbers, sizes, durations, times and dates: words in the app's `language` (ours where the
// browser lacks them, see intlFallback), in the device's region's style when it speaks that language (see
// formatLocale), the rest as `formats` says (see Formats). Dates are always Gregorian.
export const makeFormat = (language: string, formats: Formats): Format => {
  const numberingSystem = numberingSystemOf(language, formats.digits);
  const fallback = intlFallback(language);
  const words = fallback.dates;
  const locale = formatLocale(language);
  const numberLanguage = fallback.numbers ?? locale;
  const numbers = new Intl.NumberFormat(numberLanguage, { numberingSystem });
  const twoDigits = new Intl.NumberFormat(numberLanguage, {
    numberingSystem,
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  // A year is never grouped ("2026", not "2,026").
  const plain = new Intl.NumberFormat(numberLanguage, { numberingSystem, useGrouping: false });
  const hourCycle = deviceHourCycle();
  const clock = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle,
    numberingSystem,
  });
  // The language's own way where the browser lacks it, in the device's 12 or 24 hours.
  const ownTime = hourCycle === 'h11' || hourCycle === 'h12' ? words?.time12 : words?.time24;
  const timePattern = (formats.time === TimeFormat.Custom ? formats.timePattern : TIME_PATTERNS[formats.time])
    ?? ownTime;
  const timeParts = timePattern ? readPattern(timePattern) : null;
  const datePattern = (formats.date === DateFormat.Custom ? formats.datePattern : DATE_PATTERNS[formats.date])
    ?? words?.date;
  const dateParts = datePattern ? readPattern(datePattern) : null;

  const byPattern = (at: number, parts: PatternPart[]) => formatPattern(
    at,
    parts,
    locale,
    numberingSystem,
    words,
    numberLanguage,
  );

  const time = (at: number) => (timeParts ? byPattern(at, timeParts) : clock.format(at));

  const date = (at: number, withYear: boolean) => {
    if (dateParts) {
      return byPattern(at, withYear ? dateParts : withoutYear(dateParts));
    }

    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
      calendar: 'gregory',
      numberingSystem,
    }).format(at);
  };

  const month = (index: number) => words?.months[index]
    ?? new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC', calendar: 'gregory' })
      .format(Date.UTC(2000, index, 1));

  return {
    language,
    number: value => numbers.format(value),
    bytes: (bytes) => {
      let value = bytes;
      let unit = 0;

      while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value /= 1024;
        unit += 1;
      }

      return new Intl.NumberFormat(numberLanguage, {
        style: 'unit',
        unit: BYTE_UNITS[unit],
        maximumFractionDigits: unit === 0 ? 0 : 1,
        numberingSystem,
      }).format(value);
    },
    // Metres to the nearest 10 under a kilometre, then kilometres: one decimal under 10, whole above.
    distance: (meters) => {
      const km = meters >= 1000;

      return new Intl.NumberFormat(numberLanguage, {
        style: 'unit',
        unit: km ? 'kilometer' : 'meter',
        maximumFractionDigits: km && meters < 10_000 ? 1 : 0,
        numberingSystem,
      }).format(km ? meters / 1000 : Math.round(meters / 10) * 10);
    },
    duration: (ms) => {
      const seconds = Math.max(0, Math.floor(ms / 1000));

      return `${numbers.format(Math.floor(seconds / 60))}:${twoDigits.format(seconds % 60)}`;
    },
    time,
    date,
    pattern: (at, pattern) => byPattern(at, readPattern(pattern)),
    month,
    year: value => plain.format(value),
    monthYear: (year, index) => capitalize(`${month(index)} ${plain.format(year)}`, language),
    weekday: (index, long = false) => capitalize(
      byPattern(new Date(SUNDAY).setDate(new Date(SUNDAY).getDate() + index), long ? WEEKDAY : WEEKDAY_SHORT),
      language,
    ),
    // A chosen day's ISO number, counted from Sunday (0) as Date and Intl do; Auto asks the device's region.
    firstWeekday: formats.weekStart === WeekStart.Auto ? firstWeekday(locale) : formats.weekStart % 7,
    day: (at, today) => {
      // Rounded: a day with a clock change is an hour shorter or longer.
      const ago = Math.round((today - startOfDay(at)) / DAY_MS);

      if (ago === 0 || ago === 1) {
        const named = words
          ? [words.today, words.yesterday][ago]
          : new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-ago, 'day');

        return capitalize(named, language);
      }

      if (ago > 1 && ago <= WEEKDAY_DAYS) {
        return capitalize(byPattern(at, WEEKDAY), language);
      }

      // A label starts with a capital, like Today: "Воскресенье, 5. января" from "EEEE, D. MMMM".
      return capitalize(date(at, new Date(at).getFullYear() !== new Date(today).getFullYear()), language);
    },
  };
};

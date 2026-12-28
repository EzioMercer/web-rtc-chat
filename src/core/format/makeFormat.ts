import { DateFormat, Digits, type Formats, TimeFormat, WeekStart } from '../settings/types.ts';
import { capitalize } from '../../utils/capitalize.ts';
import { Period } from '../../utils/Period.ts';
import { periodStart } from '../../utils/periodStart.ts';
import { startOfDay } from '../../utils/startOfDay.ts';
import { intlFallback } from '../i18n/intlFallback.ts';
import { DATE_PATTERNS, NATIVE_DIGITS, TIME_PATTERNS } from './config.ts';
import { formatLocale } from './formatLocale.ts';
import { firstWeekday } from './firstWeekday.ts';
import { formatPattern } from './formatPattern.ts';
import { keepIntl } from './keepIntl.ts';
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

// The digits to write numbers with, or undefined for the language's usual ones.
const numberingSystemOf = (language: string, digits: Digits) => {
  if (digits === Digits.Latin) {
    return 'latn';
  }

  return digits === Digits.Native ? NATIVE_DIGITS[language] : undefined;
};

// How this device writes numbers, sizes, durations, times and dates: words in the app's `language` (ours where the
// browser lacks them, see intlFallback), in the device's region's style when it speaks that language (see
// formatLocale), the rest as `formats` says (see Formats). Dates are always Gregorian. Nothing is worked out before it
// is needed (see keepIntl); it belongs to the time zone the device was in when it was made (see useTimeZone).
export const makeFormat = (language: string, formats: Formats): Format => {
  const intl = keepIntl();
  const numberingSystem = numberingSystemOf(language, formats.digits);
  const fallback = intlFallback(language);
  const words = fallback.dates;
  const locale = formatLocale(language);
  const numbers = fallback.numbers ?? locale;
  const style = { language: locale, numbers, numberingSystem, words, intl };

  const number = (value: number, options: Intl.NumberFormatOptions = {}) => (
    intl.number(numbers, { numberingSystem, ...options }).format(value));

  const byPattern = (at: number, parts: PatternPart[]) => formatPattern(at, parts, style);

  const partsOf = (pattern: string | undefined) => (pattern ? readPattern(pattern) : null);

  const timeParts = partsOf(formats.time === TimeFormat.Custom ? formats.timePattern : TIME_PATTERNS[formats.time]);
  const dateParts = partsOf((formats.date === DateFormat.Custom ? formats.datePattern : DATE_PATTERNS[formats.date])
    ?? words?.date);

  let kept: Intl.ResolvedDateTimeFormatOptions['hourCycle'];

  // The device's own clock, 12 or 24 hours, from the browser's language and region (Safari also follows the system's
  // switch).
  const hourCycle = () => {
    kept ??= intl.date(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;

    return kept;
  };

  // The language's own way to write a time, ours where the browser lacks it, in the device's 12 or 24 hours.
  const deviceTime = (at: number) => {
    const cycle = hourCycle();

    if (words) {
      return byPattern(at, readPattern(cycle === 'h11' || cycle === 'h12' ? words.time12 : words.time24));
    }

    return intl.date(locale, { hour: 'numeric', minute: '2-digit', hourCycle: cycle, numberingSystem }).format(at);
  };

  const date = (at: number, withYear: boolean) => {
    if (dateParts) {
      return byPattern(at, withYear ? dateParts : withoutYear(dateParts));
    }

    return intl.date(locale, {
      day: 'numeric',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
      calendar: 'gregory',
      numberingSystem,
    }).format(at);
  };

  const month = (index: number) => words?.months[index]
    ?? intl.date(locale, { month: 'long', timeZone: 'UTC', calendar: 'gregory' }).format(Date.UTC(2000, index, 1));

  // A year is never grouped ("2026", not "2,026").
  const year = (value: number) => number(value, { useGrouping: false });

  return {
    language,
    number: value => number(value),
    bytes: (bytes) => {
      let value = bytes;
      let unit = 0;

      while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value /= 1024;
        unit += 1;
      }

      return number(value, {
        style: 'unit',
        unit: BYTE_UNITS[unit],
        maximumFractionDigits: unit === 0 ? 0 : 1,
      });
    },
    // Metres to the nearest 10 under a kilometre, then kilometres: one decimal under 10, whole above.
    distance: (meters) => {
      const km = meters >= 1000;

      return number(km ? meters / 1000 : Math.round(meters / 10) * 10, {
        style: 'unit',
        unit: km ? 'kilometer' : 'meter',
        maximumFractionDigits: km && meters < 10_000 ? 1 : 0,
      });
    },
    duration: (ms) => {
      const seconds = Math.max(0, Math.floor(ms / 1000));

      const rest = number(seconds % 60, { minimumIntegerDigits: 2, useGrouping: false });

      return `${number(Math.floor(seconds / 60))}:${rest}`;
    },
    time: at => (timeParts ? byPattern(at, timeParts) : deviceTime(at)),
    date,
    pattern: (at, pattern) => byPattern(at, readPattern(pattern)),
    month,
    year,
    monthYear: (inYear, index) => capitalize(`${month(index)} ${year(inYear)}`, language),
    weekday: (index, long = false) => capitalize(
      byPattern(new Date(SUNDAY).setDate(new Date(SUNDAY).getDate() + index), long ? WEEKDAY : WEEKDAY_SHORT),
      language,
    ),
    // A chosen day's ISO number, counted from Sunday (0) as Date and Intl do; Auto asks the device's region.
    get firstWeekday() {
      return formats.weekStart === WeekStart.Auto ? firstWeekday(locale) : formats.weekStart % 7;
    },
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
    startOfDay: at => startOfDay(at),
    startOfMonth: at => periodStart(at, Period.Month),
  };
};

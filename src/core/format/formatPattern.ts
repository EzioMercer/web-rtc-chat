import type { IntlWords } from '../i18n/types.ts';
import { type PatternPart, Token } from './types.ts';

// Dates are always of the Gregorian calendar, whatever a language would use by default.
const CALENDAR = 'gregory';

// A date as Intl writes it in `language`, whole or one of its parts.
const written = (
  at: Date,
  language: string,
  options: Intl.DateTimeFormatOptions,
  type?: Intl.DateTimeFormatPartTypes,
) => {
  const format = new Intl.DateTimeFormat(language, { ...options, calendar: CALENDAR });

  return type ? format.formatToParts(at).find(part => part.type === type)?.value ?? '' : format.format(at);
};

// Writes a moment by a pattern (see readPattern): numbers with `numberingSystem` (undefined: the language's usual
// digits) in `numbers`' way, names in `language`, or from `words` where the browser lacks them (see intlFallback).
// A month name next to a day takes the form the language uses with a day ("29 февраля", not "февраль"), which Intl
// gives only when asked for both; where that form is a bare number (Japanese "2" of "2月9日"), the month's own name
// ("2月") is used instead.
export const formatPattern = (
  at: number,
  parts: PatternPart[],
  language: string,
  numberingSystem: string | undefined,
  words: IntlWords | null = null,
  numbers = language,
): string => {
  const date = new Date(at);
  const withDay = parts.some(part => 'token' in part && (part.token === Token.Day || part.token === Token.Day2));

  const number = (value: number, digits = 1) => new Intl.NumberFormat(numbers, {
    numberingSystem,
    minimumIntegerDigits: digits,
    useGrouping: false,
  }).format(value);

  const month = (style: 'long' | 'short') => {
    if (words) {
      const names = style === 'long'
        ? (withDay && words.monthsWithDay) || words.months
        : (withDay && words.monthsShortWithDay) || words.monthsShort;

      return names[date.getMonth()];
    }

    const nextToDay = withDay ? written(date, language, { month: style, day: 'numeric' }, 'month') : '';

    return nextToDay && !/^\p{Nd}+$/u.test(nextToDay) ? nextToDay : written(date, language, { month: style });
  };

  const weekday = (style: 'long' | 'short') => (words
    ? (style === 'long' ? words.weekdays : words.weekdaysShort)[date.getDay()]
    : written(date, language, { weekday: style }));

  const hour12 = date.getHours() % 12 || 12;

  const write = (token: Token): string => {
    switch (token) {
      case Token.Year4: return number(date.getFullYear());
      case Token.Year2: return number(date.getFullYear() % 100, 2);
      case Token.MonthLong: return month('long');
      case Token.MonthShort: return month('short');
      case Token.Month2: return number(date.getMonth() + 1, 2);
      case Token.Month: return number(date.getMonth() + 1);
      case Token.Day2: return number(date.getDate(), 2);
      case Token.Day: return number(date.getDate());
      case Token.WeekdayLong: return weekday('long');
      case Token.WeekdayShort: return weekday('short');
      case Token.Hour24Padded: return number(date.getHours(), 2);
      case Token.Hour24: return number(date.getHours());
      case Token.Hour12Padded: return number(hour12, 2);
      case Token.Hour12: return number(hour12);
      case Token.Minute: return number(date.getMinutes(), 2);
      case Token.DayPeriod: return words
        ? words.dayPeriods[date.getHours() < 12 ? 0 : 1]
        : written(date, language, { hour: 'numeric', hourCycle: 'h12' }, 'dayPeriod');
    }
  };

  return parts.map(part => ('token' in part ? write(part.token) : part.text)).join('');
};

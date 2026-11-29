import type { PlainKey } from '../i18n/types.ts';
import { MAX_DATE_PATTERN, MAX_TIME_PATTERN, PATTERN_SEPARATORS } from './config.ts';
import { readPattern } from './readPattern.ts';
import { Token } from './types.ts';

// Each letter's part of a date or time, so a part is used once: "HH:mm" but not "HH:HH" or "DD D".
const TIME_PARTS: Partial<Record<Token, string>> = {
  [Token.Hour24]: 'hour',
  [Token.Hour24Padded]: 'hour',
  [Token.Hour12]: 'hour',
  [Token.Hour12Padded]: 'hour',
  [Token.Minute]: 'minute',
  [Token.DayPeriod]: 'period',
};

const DATE_PARTS: Partial<Record<Token, string>> = {
  [Token.Day]: 'day',
  [Token.Day2]: 'day',
  [Token.Month]: 'month',
  [Token.Month2]: 'month',
  [Token.MonthShort]: 'month',
  [Token.MonthLong]: 'month',
  [Token.Year2]: 'year',
  [Token.Year4]: 'year',
  [Token.WeekdayShort]: 'weekday',
  [Token.WeekdayLong]: 'weekday',
};

// What is wrong with a custom pattern, or null. Only the letters of its kind and a few separators are allowed, each
// part once, so it can only write a date or a time: no words of one's own. A date needs its day and month, a time
// its hour and minutes.
export const checkPattern = (pattern: string, isTime: boolean): PlainKey | null => {
  if (pattern.length > (isTime ? MAX_TIME_PATTERN : MAX_DATE_PATTERN)) {
    return 'formats.tooLong';
  }

  // Quotes would keep any text as it is.
  if (pattern.includes('\'')) {
    return 'formats.onlyLetters';
  }

  const kinds = isTime ? TIME_PARTS : DATE_PARTS;
  const used = new Set<string>();

  for (const part of readPattern(pattern)) {
    if ('text' in part) {
      if ([...part.text].some(char => !PATTERN_SEPARATORS.includes(char))) {
        return 'formats.onlyLetters';
      }

      continue;
    }

    const kind = kinds[part.token];

    if (!kind) {
      return 'formats.onlyLetters';
    }

    if (used.has(kind)) {
      return 'formats.once';
    }

    used.add(kind);
  }

  if (isTime) {
    if (!used.has('hour')) {
      return 'formats.needsHour';
    }

    return used.has('minute') ? null : 'formats.needsMinutes';
  }

  if (!used.has('day')) {
    return 'formats.needsDay';
  }

  return used.has('month') ? null : 'formats.needsMonth';
};

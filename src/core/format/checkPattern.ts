import type { PlainKey } from '../i18n/types.ts';
import { MAX_PATTERN } from './config.ts';
import { readPattern } from './readPattern.ts';
import { Token } from './types.ts';

const has = (pattern: string, tokens: Token[]) => readPattern(pattern)
  .some(part => 'token' in part && tokens.includes(part.token));

// What is wrong with a custom pattern, or null: a date needs its day and month, a time its hour and minutes.
export const checkPattern = (pattern: string, isTime: boolean): PlainKey | null => {
  if (pattern.length > MAX_PATTERN) {
    return 'formats.tooLong';
  }

  if (isTime) {
    if (!has(pattern, [Token.Hour24, Token.Hour24Padded, Token.Hour12, Token.Hour12Padded])) {
      return 'formats.needsHour';
    }

    return has(pattern, [Token.Minute]) ? null : 'formats.needsMinutes';
  }

  if (!has(pattern, [Token.Day, Token.Day2])) {
    return 'formats.needsDay';
  }

  return has(pattern, [Token.Month, Token.Month2, Token.MonthShort, Token.MonthLong]) ? null : 'formats.needsMonth';
};

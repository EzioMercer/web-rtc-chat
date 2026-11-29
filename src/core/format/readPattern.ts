import { type PatternPart, Token } from './types.ts';

// The letters, longest first so "MMMM" isn't read as "MM" twice.
const LETTERS: [string, Token][] = [
  ['YYYY', Token.Year4],
  ['YY', Token.Year2],
  ['MMMM', Token.MonthLong],
  ['MMM', Token.MonthShort],
  ['MM', Token.Month2],
  ['M', Token.Month],
  ['DD', Token.Day2],
  ['D', Token.Day],
  ['EEEE', Token.WeekdayLong],
  ['EEE', Token.WeekdayShort],
  ['HH', Token.Hour24Padded],
  ['H', Token.Hour24],
  ['hh', Token.Hour12Padded],
  ['h', Token.Hour12],
  ['mm', Token.Minute],
  ['a', Token.DayPeriod],
];

// Reads a date or time pattern like Windows' and most libraries': YYYY 2026, YY 26, MMMM February, MMM Feb, MM 02,
// M 2, DD 09, D 9, EEEE Monday, EEE Mon, HH 13, H 13, hh 01, h 1, mm 05, a PM. Anything else is kept as it is; text
// in 'single quotes' too, even letters ('' is a quote).
export const readPattern = (pattern: string): PatternPart[] => {
  const parts: PatternPart[] = [];

  const text = (more: string) => {
    const last = parts.at(-1);

    if (last && 'text' in last) {
      last.text += more;
    } else {
      parts.push({ text: more });
    }
  };

  let at = 0;

  while (at < pattern.length) {
    if (pattern[at] === '\'') {
      // Quoted text: kept as it is up to the closing quote; '' is a quote, inside or out.
      at += 1;

      if (pattern[at] === '\'') {
        text('\'');
        at += 1;
        continue;
      }

      while (at < pattern.length) {
        if (pattern[at] === '\'' && pattern[at + 1] === '\'') {
          text('\'');
          at += 2;
        } else if (pattern[at] === '\'') {
          at += 1;
          break;
        } else {
          text(pattern[at]);
          at += 1;
        }
      }

      continue;
    }

    const letter = LETTERS.find(([letters]) => pattern.startsWith(letters, at));

    if (letter) {
      parts.push({ token: letter[1] });
      at += letter[0].length;
    } else {
      text(pattern[at]);
      at += 1;
    }
  }

  return parts;
};

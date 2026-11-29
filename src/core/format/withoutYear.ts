import { type PatternPart, Token } from './types.ts';

const isYear = (part: PatternPart) => 'token' in part && (part.token === Token.Year4 || part.token === Token.Year2);

// A date pattern for a date of this year: its year left out, with the text that separated it ("DD.MM.YYYY" ->
// "DD.MM", "MMMM D, YYYY" -> "MMMM D", "YYYY-MM-DD" -> "MM-DD").
export const withoutYear = (parts: PatternPart[]): PatternPart[] => {
  const kept = [...parts];

  for (let at = kept.findIndex(isYear); at !== -1; at = kept.findIndex(isYear)) {
    kept.splice(at, 1);

    if (at > 0 && 'text' in kept[at - 1]) {
      kept.splice(at - 1, 1);
    } else if (at < kept.length && 'text' in kept[at]) {
      kept.splice(at, 1);
    }
  }

  return kept;
};

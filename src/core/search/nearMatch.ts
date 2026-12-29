import { GROUP_POINTS } from './config.ts';
import { phraseOf } from './phraseOf.ts';
import { searchMatch } from './searchMatch.ts';
import type { Piece } from './types.ts';

// Asks SQLite's word list for messages with some two pieces typed one after the other near each other. Those of the
// first two groups are all among them: when all steps are that few points on average, one of them is.
export const nearMatch = (pieces: Piece[]): string => {
  const near = pieces.slice(1).map(({ words }, i) => (
    `NEAR(${phraseOf(pieces[i].words, true)} ${phraseOf(words, true)}, ${GROUP_POINTS - 1})`
  ));

  return pieces.length === 2 ? near[0] : `(${near.join(' OR ')}) AND ${searchMatch(pieces)}`;
};

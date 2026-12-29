import { BACK_POINTS, BEGUN_POINTS, FAR_POINTS, UNMARKED_POINTS } from './config.ts';
import { isWholeAt } from './isWholeAt.ts';
import { marksOf } from './marksOf.ts';
import { standsAt } from './standsAt.ts';
import type { Piece, Word } from './types.ts';

// The points of a piece itself, where it stands in the text (see config).
const ownPoints = (piece: Piece, text: string, words: Word[], at: number, whole: boolean): number => {
  const begun = whole && !isWholeAt(piece, words, at) ? BEGUN_POINTS : 0;

  const unmarked = piece.marks.some((asked, i) => {
    if (!asked.size) {
      return false;
    }

    const { at: from, length } = words[at + i];
    const written = marksOf(text.slice(from, from + length));

    return [...asked].some(([place, letter]) => written.get(place) !== letter);
  });

  return begun + (unmarked ? UNMARKED_POINTS : 0);
};

// How far a text is from what was typed (see config): its steps from piece to piece on average, and what its pieces
// themselves are given, on average too, so two words and ten are measured alike. Of all the places where the pieces
// stand, those that give the fewest points. `whole`: which pieces some message has with their last word whole; being
// only begun is no mistake when none does. Null: a piece isn't there.
export const pointsOf = (text: string, words: Word[], pieces: Piece[], whole: boolean[]): number | null => {
  // Both averages in whole numbers: only the sum is divided.
  const stepWeight = pieces.length;
  const ownWeight = Math.max(1, pieces.length - 1);
  const far = FAR_POINTS * stepWeight;
  const back = BACK_POINTS * stepWeight;
  let least = 0;
  // The fewest points up to the piece before, by the word it stands at.
  let before: number[] = [];
  let size = 0;

  for (let n = 0; n < pieces.length; n += 1) {
    const piece = pieces[n];
    const here = new Array<number>(words.length).fill(Infinity);
    // The least of those that end before the word looked at.
    let passed = Infinity;
    let next = Infinity;

    for (let at = 0; at < words.length; at += 1) {
      passed = Math.min(passed, before[at - size] ?? Infinity);

      if (!standsAt(piece, words, at)) {
        continue;
      }

      // Any place at all: at worst as far as can be, the other way round.
      let points = n === 0 ? 0 : Math.min(passed + far, least + back + far);
      const end = at + piece.words.length;

      for (let between = 0; n > 0 && between < FAR_POINTS; between += 1) {
        points = Math.min(
          points,
          (before[at - size - between] ?? Infinity) + between * stepWeight,
          (before[end + between] ?? Infinity) + back + between * stepWeight,
        );
      }

      here[at] = points + ownPoints(piece, text, words, at, whole[n]) * ownWeight;
      next = Math.min(next, here[at]);
    }

    if (next === Infinity) {
      return null;
    }

    before = here;
    least = next;
    size = piece.words.length;
  }

  return least / (stepWeight * ownWeight);
};

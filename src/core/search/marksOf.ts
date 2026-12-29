import { plainText } from '../../utils/plainText.ts';
import { sameLetters } from '../../utils/sameLetters.ts';
import type { Marks } from './types.ts';

// A letter with its accents.
const LETTERS = /\P{M}\p{M}*/gsu;

// The letters of a word that aren't written as they are searched (é, ı, ß: see plainText), each by its place in the
// word as it is searched.
export const marksOf = (word: string): Marks => {
  const marks: Marks = new Map();
  let at = 0;

  (sameLetters(word).match(LETTERS) ?? []).forEach((letter) => {
    const plain = plainText(letter);

    if (plain !== letter) {
      marks.set(at, letter);
    }

    at += plain.length;
  });

  return marks;
};

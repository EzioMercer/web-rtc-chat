import { marksOf } from './marksOf.ts';
import type { Piece } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// What was typed to search for, taken apart: each piece between spaces, with the words in it (several for "10:30" or
// Chinese). All pieces must be in a message, in any order; the words of one beside each other, the last one may be only
// begun.
export const askedPieces = (typed: string): Piece[] => typed.split(/\s+/)
  .map(text => wordsIn(text).map(({ word, at, length }) => ({ word, marks: marksOf(text.slice(at, at + length)) })))
  .filter(words => words.length > 0)
  .map(words => ({ words: words.map(({ word }) => word), marks: words.map(({ marks }) => marks) }));

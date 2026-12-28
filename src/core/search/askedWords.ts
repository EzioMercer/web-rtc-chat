import { wordsIn } from './wordsIn.ts';

// What was typed to search for, taken apart: a list for each piece between spaces, of the words in it (several for
// "10:30" or Chinese). All pieces must be in a message, in any order; the words of one beside each other, the last one
// may be only begun.
export const askedWords = (typed: string): string[][] => typed.split(/\s+/)
  .map(piece => wordsIn(piece).map(({ word }) => word))
  .filter(words => words.length > 0);

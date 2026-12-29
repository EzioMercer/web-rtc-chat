import type { Piece, Word } from './types.ts';

// Whether a piece of a search is in a text from its word number `at` on: its words beside each other, of the last one
// at least the beginning.
export const standsAt = ({ words: asked }: Piece, words: Word[], at: number): boolean => asked.every((word, i) => {
  const there = words[at + i]?.word;

  return i === asked.length - 1 ? there?.startsWith(word) : there === word;
});

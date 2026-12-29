import type { Piece, Word } from './types.ts';

// Whether a piece of a search is in a text from its word number `at` on with all of its last word, not only begun.
export const isWholeAt = ({ words: asked }: Piece, words: Word[], at: number): boolean => (
  asked.every((word, i) => words[at + i]?.word === word)
);

import { phraseOf } from './phraseOf.ts';
import type { Piece } from './types.ts';

// Asks SQLite's word list for every message a search finds: those that have all of its pieces, in any order.
export const searchMatch = (pieces: Piece[]): string => (
  pieces.map(({ words }) => phraseOf(words, true)).join(' AND ')
);

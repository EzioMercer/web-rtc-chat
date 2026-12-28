import { askedWords } from './askedWords.ts';

// A search as SQLite's word list takes it (FTS5's MATCH): each piece a phrase whose last word may be only begun. The
// words are only letters, digits and emojis, so nothing in them means anything else there. Null: nothing to look for.
export const searchMatch = (typed: string): string | null => (
  askedWords(typed).map(words => `"${words.join(' ')}" *`).join(' AND ') || null
);

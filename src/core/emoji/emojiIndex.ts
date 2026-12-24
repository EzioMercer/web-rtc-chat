import { plainText } from '../../utils/plainText.ts';
import type { EmojiWords } from './types.ts';

// What the search looks through, per emoji: each of its words and phrases ("big cat") and each word of a phrase,
// without case or accents.
export type EmojiIndex = Map<string, string[]>;

// The last one made: making it takes a phone long enough to feel at every letter typed.
let last: { languages: EmojiWords[]; index: EmojiIndex } | null = null;

// The search's index from the emoji words of one or more languages (the app's, then English). Made once for the same
// words.
export const emojiIndex = (languages: EmojiWords[]): EmojiIndex => {
  if (last?.languages.length === languages.length && last.languages.every((words, i) => words === languages[i])) {
    return last.index;
  }

  const index: EmojiIndex = new Map();

  for (const words of languages) {
    for (const [emoji, line] of Object.entries(words)) {
      const phrases = plainText(line).split('|');
      const tokens = [...phrases, ...phrases.flatMap(phrase => (phrase.includes(' ') ? phrase.split(/\s+/) : []))];

      index.set(emoji, [...new Set([...index.get(emoji) ?? [], ...tokens])]);
    }
  }

  last = { languages, index };

  return index;
};

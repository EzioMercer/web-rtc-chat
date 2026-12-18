import { plainText } from '../../utils/plainText.ts';
import type { EmojiWords } from './types.ts';

// What the search looks through, per emoji: each of its words and phrases ("big cat") and each word of a phrase,
// without case or accents.
export type EmojiIndex = Map<string, string[]>;

// The search's index from the emoji words of one or more languages (the app's, then English).
export const emojiIndex = (languages: EmojiWords[]): EmojiIndex => {
  const index: EmojiIndex = new Map();

  for (const words of languages) {
    for (const [emoji, line] of Object.entries(words)) {
      const phrases = plainText(line).split('|');
      const tokens = [...phrases, ...phrases.flatMap(phrase => (phrase.includes(' ') ? phrase.split(/\s+/) : []))];

      index.set(emoji, [...new Set([...index.get(emoji) ?? [], ...tokens])]);
    }
  }

  return index;
};

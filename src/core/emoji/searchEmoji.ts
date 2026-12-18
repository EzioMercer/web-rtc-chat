import type { EmojiIndex } from './emojiIndex.ts';
import { plainText } from '../../utils/plainText.ts';

// Written without spaces between words (Chinese, Japanese): a typed word may be anywhere in one of the emoji's.
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

// How well an emoji's words fit one typed word: 2 a whole word, 1 the start of one, 0 not at all.
const fit = (tokens: string[], typed: string) => {
  if (tokens.includes(typed)) {
    return 2;
  }

  const inside = NO_SPACES.test(typed);

  return tokens.some(token => (inside ? token.includes(typed) : token.startsWith(typed))) ? 1 : 0;
};

// The emojis whose words fit what was typed, every typed word in one of each: those where each is a whole word
// first ("cat" finds 🐱 before 🫴, "catch"), each group in the given order.
export const searchEmoji = (index: EmojiIndex, emojis: string[], query: string): string[] => {
  const typed = plainText(query.trim()).split(/\s+/).filter(Boolean);

  if (!typed.length) {
    return [];
  }

  const whole: string[] = [];
  const starts: string[] = [];

  for (const emoji of emojis) {
    const tokens = index.get(emoji) ?? [];
    const fits = typed.map(word => fit(tokens, word));

    if (fits.every(value => value === 2)) {
      whole.push(emoji);
    } else if (fits.every(value => value > 0)) {
      starts.push(emoji);
    }
  }

  return [...whole, ...starts];
};

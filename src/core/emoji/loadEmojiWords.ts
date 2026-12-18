import type { EmojiWords } from './types.ts';

// Each language's emoji words (src/locales/emoji/<code>.json, made by scripts/make-emoji-data.mjs), a file of its own
// in the build, downloaded only when the grid opens in that language. The worker keeps them with their language.
const WORD_FILES = import.meta.glob<EmojiWords>('../../locales/emoji/*.json', { import: 'default' });

const loaded = new Map<string, Promise<EmojiWords>>();

// A language's emoji words, or none where there is no file or it can't be fetched (offline): the search then goes by
// the other words it has. A failure is tried again next time.
export const loadEmojiWords = (code: string): Promise<EmojiWords> => {
  const load = WORD_FILES[`../../locales/emoji/${code}.json`];

  if (!load) {
    return Promise.resolve({});
  }

  const words = loaded.get(code) ?? load().catch(() => {
    loaded.delete(code);

    return {};
  });

  loaded.set(code, words);

  return words;
};

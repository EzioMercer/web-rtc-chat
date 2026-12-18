import type { EmojiList } from './types.ts';

let loading: Promise<EmojiList> | null = null;

// Every emoji, loaded the first time the grid opens (a file of its own in the build). A failure (offline before the
// worker kept it) is tried again next time.
export const loadEmojiList = (): Promise<EmojiList> => {
  loading ??= import('./emojiList.json').then(module => module.default as EmojiList).catch((err: unknown) => {
    loading = null;
    throw err;
  });

  return loading;
};

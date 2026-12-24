import { onDemand } from '../loading/onDemand.ts';
import type { EmojiList } from './types.ts';

const emojiList = onDemand(() => import('./emojiList.json').then(module => module.default as EmojiList));

// Every emoji, loaded the first time the grid opens (a file of its own in the build).
export const loadEmojiList = emojiList.load;

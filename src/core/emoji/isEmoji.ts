import { MAX_EMOJI_CHARS } from './config.ts';

// One emoji from Unicode's list, as a person sees it: skin tones, flags and emojis joined into one (👨‍👩‍👧) count as
// one. The browser's own list is used, so an emoji newer than it is refused (it couldn't draw it either).
const ONE_EMOJI = /^\p{RGI_Emoji}$/v;

// Exactly one emoji, as a mood or a reaction is saved and sent.
export const isEmoji = (value: unknown): value is string => (
  typeof value === 'string' && value.length <= MAX_EMOJI_CHARS && ONE_EMOJI.test(value)
);

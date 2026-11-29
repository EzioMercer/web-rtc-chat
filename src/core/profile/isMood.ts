import { MAX_MOOD_CHARS } from './config.ts';

// One emoji from Unicode's list, as a person sees it: skin tones, flags and emojis joined into one (👨‍👩‍👧) count as
// one. The browser's own list is used, so an emoji newer than it is refused (it couldn't draw it either).
const ONE_EMOJI = /^\p{RGI_Emoji}$/v;

// A mood as we save and send it: exactly one emoji.
export const isMood = (value: unknown): value is string => (
  typeof value === 'string' && value.length <= MAX_MOOD_CHARS && ONE_EMOJI.test(value)
);

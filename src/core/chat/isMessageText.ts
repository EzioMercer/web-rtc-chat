import { MAX_TEXT_CHARS } from './config.ts';

// What may be sent or accepted as a message's text (a text, or a file's caption): at most MAX_TEXT_CHARS, and never
// only spaces and new lines, which would be an empty bubble.
export const isMessageText = (value: unknown): value is string => typeof value === 'string'
  && value.length <= MAX_TEXT_CHARS && value.trim() !== '';

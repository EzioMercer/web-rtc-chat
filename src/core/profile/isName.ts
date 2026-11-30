import { MAX_NAME_CHARS } from './config.ts';

// A first or last name as we save and send it: one line, no spaces at either end, '' for none.
export const isName = (value: unknown): value is string => (
  typeof value === 'string' && value.length <= MAX_NAME_CHARS && value === value.trim() && !/\p{Cc}/u.test(value)
);

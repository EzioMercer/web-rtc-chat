import type { Span } from '../search/types.ts';
import type { Speech, TimeRange } from './types.ts';

// When these characters of the text are said: from the first word they touch to the last. Null: they touch none.
export const timeOf = ({ words }: Speech, { at, length }: Span): TimeRange | null => {
  const touched = words.filter(word => word.at < at + length && word.at + word.length > at);
  const last = touched.at(-1);

  return last ? { from: touched[0].from, to: last.to } : null;
};

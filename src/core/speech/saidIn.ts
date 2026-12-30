import type { Span } from '../search/types.ts';
import type { Speech, TimeRange } from './types.ts';

// The words said in a stretch of the sound, as their place in the text: those whose middle is in it, so a text of
// another language or model, whose words begin and end a little elsewhere, gives the same ones. Null: none.
export const saidIn = ({ words }: Speech, { from, to }: TimeRange): Span | null => {
  const said = words.filter((word) => {
    const middle = (word.from + word.to) / 2;

    return middle >= from && middle <= to;
  });
  const first = said[0];
  const last = said.at(-1);

  return first && last ? { at: first.at, length: last.at + last.length - first.at } : null;
};

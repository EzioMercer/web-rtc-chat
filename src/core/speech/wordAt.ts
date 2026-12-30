import type { Speech } from './types.ts';

// Which word is being said at `ms`: the last one begun by then, also in the pause after it; -1 before the first.
export const wordAt = ({ words }: Speech, ms: number): number => {
  let low = 0;
  let high = words.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (words[middle].from <= ms) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low - 1;
};

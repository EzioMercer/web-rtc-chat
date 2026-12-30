import type { TimeRange } from './types.ts';

// Which of these (words, captions: in their order) is said at `ms`: the last one begun by then, also in the pause after
// it; -1 before the first.
export const begunAt = (ranges: TimeRange[], ms: number): number => {
  let low = 0;
  let high = ranges.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (ranges[middle].from <= ms) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low - 1;
};

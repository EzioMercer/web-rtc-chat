import type { ShelfMonth } from './types.ts';

// How many of its month's messages stand before the one at `index` of a list drawn month by month (the newest first),
// also those not drawn: `skipped` of the first month's are not.
export const skippedBefore = (months: ShelfMonth[], index: number, skipped: number): number => {
  let from = 0;

  for (const [i, { messages }] of months.entries()) {
    if (index < from + messages.length) {
      return index - from + (i === 0 ? skipped : 0);
    }

    from += messages.length;
  }

  return 0;
};

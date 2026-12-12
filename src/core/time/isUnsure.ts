import type { Unsure } from './types.ts';

const isTime = (value: unknown) => typeof value === 'number' && Number.isFinite(value);

// Whether `value` is what a message stamped while the world's time wasn't known carries (see Unsure).
export const isUnsure = (value: unknown): value is Unsure => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { page, tick, low, at } = value as Partial<Unsure>;

  return typeof page === 'string' && page.length <= 64 && isTime(tick)
    && (low === undefined || isTime(low)) && (at === undefined || isTime(at));
};

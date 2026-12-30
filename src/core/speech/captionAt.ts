import { begunAt } from './begunAt.ts';
import type { Caption, TimeRange } from './types.ts';

// Which caption shows at `ms`; -1: nothing is said then; null: that moment isn't written out yet (`written`: what is,
// while it goes on).
export const captionAt = (captions: Caption[], ms: number, written?: TimeRange[]): number | null => {
  const at = begunAt(captions, ms);

  if (at >= 0 && ms < captions[at].to) {
    return at;
  }

  return written && !written.some(({ from, to }) => from <= ms && ms < to) ? null : -1;
};

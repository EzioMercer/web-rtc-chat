import { clockState } from './clockState.ts';
import { now } from './now.ts';
import type { Stamp } from './types.ts';

// The time of something happening now (a message written or arrived). While the world's time isn't known it is the
// device clock's, marked unsure with what is needed to correct it later (see Unsure, settledTimes).
export const stamp = (): Stamp => {
  if (clockState.world !== null) {
    return { at: now() };
  }

  return {
    at: now(),
    unsure: {
      page: clockState.page,
      tick: performance.now(),
      ...(clockState.lastWorld > 0 ? { low: clockState.lastWorld } : {}),
    },
  };
};

import { clockState } from './clockState.ts';

// The time now, in ms since 1970 (UTC): the world's, kept with the stopwatch since the last check, or the device
// clock's with the last known difference until there is one (see clockState). Every time saved, sent or shown comes
// from here; the device clock itself is read only in core/time (lint enforces it).
export const now = (): number => (clockState.world === null
  ? Date.now() + clockState.offset
  : clockState.world + (performance.now() - clockState.tick));

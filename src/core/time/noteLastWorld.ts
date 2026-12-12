import { clockState } from './clockState.ts';

// The latest world time an earlier page load knew (saved encrypted, read after unlock): times stamped while the
// world's time isn't known can't be before it (see Unsure).
export const noteLastWorld = (time: number) => {
  if (Number.isFinite(time)) {
    clockState.lastWorld = Math.max(clockState.lastWorld, time);
  }
};

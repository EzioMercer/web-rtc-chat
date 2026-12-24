import { clockDrift } from './clockDrift.ts';
import { clockJumped } from './clockJumped.ts';
import { clockState } from './clockState.ts';

// Compares the device clock with the stopwatch, which the device clock's changes don't move. Returns whether they
// parted by more than JUMP_MS since the last time:
// - the device clock went back: only a change by hand does that (the stopwatch never runs ahead of it), so the
//   world's time kept with the stopwatch still holds, and only the difference to the device clock is new;
// - it went ahead: changed by hand, or the device slept and the stopwatch stopped meanwhile (some systems do that).
//   The two can't be told apart, so the world's time isn't known until the next check, and the device clock (with
//   the last difference, right after a sleep) stands in.
export const watchClock = (): boolean => {
  const drift = clockDrift();
  const jumped = clockJumped(clockState.drift);
  const back = drift < clockState.drift;

  clockState.drift = drift;

  if (!jumped) {
    return false;
  }

  if (clockState.world !== null) {
    const known = clockState.world + (performance.now() - clockState.tick);

    clockState.lastWorld = Math.max(clockState.lastWorld, known);

    if (back) {
      clockState.offset = known - Date.now();

      return true;
    }
  }

  clockState.world = null;
  clockState.jumpTick = performance.now();

  return true;
};

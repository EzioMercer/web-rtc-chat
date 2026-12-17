import { DOUBLE_TAP_MAX, DOUBLE_TAP_MIN, DOUBLE_TAP_WAIT, DOUBLE_TAPS_KEPT } from '../config.ts';

// How long the person's double taps take, from the first tap to the second (ms), the last few: only in memory, so a
// reload starts from DOUBLE_TAP_WAIT again. The browser sends a double-click by the system's own setting, which a
// page can't read, so it is learned from the double taps themselves: one slower than the wait still comes as a
// double-click after the menu opened, and makes the wait longer from then on.
let taps: number[] = [];

export const doubleTaps = {
  // How long a tap that opens a menu waits for a second one.
  wait: () => (taps.length
    ? Math.min(DOUBLE_TAP_MAX, Math.max(DOUBLE_TAP_MIN, Math.round(Math.max(...taps) * 1.5)))
    : DOUBLE_TAP_WAIT),
  note: (ms: number) => {
    taps = [...taps, ms].slice(-DOUBLE_TAPS_KEPT);
  },
};

// A finger held on a chat in the list this long (ms) selects it (see ContactRow)...
export const HOLD_MS = 500;

// ...unless it moved this far (px): then it is scrolling.
export const HOLD_SLOP = 10;

// A snoozed chat is drawn as such until its snooze ends; the clock is looked at again at least this often (ms)
// meanwhile, as a device that slept wakes up with its timers late (see useSnoozeTime).
export const SNOOZE_LOOK_MS = 60_000;

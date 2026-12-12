// The app's clock, for as long as the page lives (it holds one identity; see CLAUDE.md). The world's time is known
// from a check (see checkTime): `world` at stopwatch time `tick` (performance.now(), which the device clock's changes
// don't move). Until a check, after a jump (the device clock changed or the device slept) or offline, the device
// clock stands in, with `offset`, the last known difference between the world's time and the device clock's.
export const clockState = {
  // The last check's answer, while it holds: null before one, and from a jump until the next one.
  world: null as number | null,
  tick: 0,
  // World time minus the device clock's, from the last check (also an earlier page's: saved, see startClock).
  offset: 0,
  // Whether any check gave the world's time on this device (now or before, saved with `offset`).
  everChecked: false,
  // The device clock minus the stopwatch, as last compared (see watchClock).
  drift: 0,
  // When a jump was last noticed, on the stopwatch.
  jumpTick: -Infinity,
  // The latest world time known (also from an earlier page, see noteLastWorld): times stamped while it isn't known
  // can't be before it.
  lastWorld: 0,
  // This page load, told apart from others in times stamped while the world's time wasn't known (see Unsure).
  page: crypto.randomUUID(),
};

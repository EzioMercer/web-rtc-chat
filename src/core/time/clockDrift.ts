// The device clock minus the stopwatch (performance.now()). It stays the same but for a jump: the clock was changed, or
// the device slept and the stopwatch stopped meanwhile (some systems do that).
export const clockDrift = (): number => Date.now() - performance.now();

// A time in ms the other side sent (how long something still runs, or waited), at most `max`; 0 if it isn't one.
export const signalTime = (value: unknown, max: number): number => (
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(value, max) : 0
);

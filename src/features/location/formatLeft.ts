import type { TextRef } from '../../core/i18n/types.ts';

// How long a live location still runs: "42 min", "1 h 20 min" (rounded up, so it never says 0).
export const formatLeft = (ms: number): TextRef => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));

  if (minutes < 60) {
    return { key: 'left.minutes', values: { count: minutes } };
  }

  const rest = minutes % 60;

  return rest
    ? { key: 'left.hoursMinutes', values: { hours: Math.floor(minutes / 60), minutes: rest } }
    : { key: 'left.hours', values: { count: minutes / 60 } };
};

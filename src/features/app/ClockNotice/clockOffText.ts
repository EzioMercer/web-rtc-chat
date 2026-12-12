import type { TextRef } from '../../../core/i18n/types.ts';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
// Up to this many hours the difference is said in hours, then in days.
const MOST_HOURS = 48;

// How far the device clock is off, in the largest unit that fits, rounded: "3 minutes", "5 hours", "2 days".
export const clockOffText = (off: number): TextRef => {
  const size = Math.abs(off);
  // Rounded first, so 59.6 minutes is said as 1 hour, not 60 minutes.
  const minutes = Math.max(1, Math.round(size / MINUTE_MS));
  const hours = Math.round(size / HOUR_MS);

  if (minutes < 60) {
    return { key: 'clock.minutes', values: { count: minutes } };
  }

  if (hours < MOST_HOURS) {
    return { key: 'clock.hours', values: { count: hours } };
  }

  return { key: 'clock.days', values: { count: Math.round(size / DAY_MS) } };
};

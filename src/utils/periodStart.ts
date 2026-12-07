import { Period } from './Period.ts';

// Midnight at the start of the day, month or year `at` falls on, in the device's own time zone.
export const periodStart = (at: number, period: Period): number => {
  const date = new Date(at);

  date.setHours(0, 0, 0, 0);

  if (period !== Period.Day) {
    date.setDate(1);
  }

  if (period === Period.Year) {
    date.setMonth(0);
  }

  return date.getTime();
};

import { Period } from './Period.ts';
import { periodStart } from './periodStart.ts';

// The start of the day, month or year after the one `at` falls on (from its noon or middle: a day with a clock change
// is an hour shorter or longer).
export const periodAfter = (at: number, period: Period): number => {
  const date = new Date(periodStart(at, period));

  if (period === Period.Day) {
    date.setHours(36);
  } else if (period === Period.Month) {
    date.setMonth(date.getMonth() + 1);
  } else {
    date.setFullYear(date.getFullYear() + 1);
  }

  return periodStart(date.getTime(), period);
};

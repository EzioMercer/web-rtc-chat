import type { TextRef } from '../core/i18n/types.ts';
import { formatClock } from './formatClock.ts';
import { startOfDay } from './startOfDay.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;
const YEAR_MONTHS = 12;

// Whole calendar months from one day to another. A month has passed on the same date of the next month, or on its
// last day when that month is shorter (31 January to 28 February), so months of 28 to 31 days all count as one.
const monthsBetween = (from: Date, to: Date) => {
  const months = (to.getFullYear() - from.getFullYear()) * YEAR_MONTHS + to.getMonth() - from.getMonth();
  const lastDay = new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate();

  return to.getDate() >= Math.min(from.getDate(), lastDay) ? months : months - 1;
};

// When we were last connected to a contact, as other messengers show "last seen": the time today, "yesterday",
// exact days in the last week, then whole weeks until a calendar month has passed, then months, then years. Counted
// in calendar days of the device's time zone; `today` is the start of today (see startOfDay).
export const formatLastConnected = (at: number, today: number): TextRef => {
  // Rounded: a day with a clock change is an hour shorter or longer.
  const days = Math.round((today - startOfDay(at)) / DAY_MS);

  // Today, or a time ahead of this device's clock.
  if (days <= 0) {
    return { key: 'status.lastAt', values: { time: formatClock(at) } };
  }

  if (days === 1) {
    return { key: 'status.lastYesterday' };
  }

  if (days < WEEK_DAYS) {
    return { key: 'status.lastDays', values: { count: days } };
  }

  const months = monthsBetween(new Date(at), new Date(today));

  if (months >= YEAR_MONTHS) {
    return { key: 'status.lastYears', values: { count: Math.floor(months / YEAR_MONTHS) } };
  }

  if (months >= 1) {
    return { key: 'status.lastMonths', values: { count: months } };
  }

  return { key: 'status.lastWeeks', values: { count: Math.floor(days / WEEK_DAYS) } };
};

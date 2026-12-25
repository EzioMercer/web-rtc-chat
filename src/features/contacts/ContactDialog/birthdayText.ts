import type { Format } from '../../../core/format/types.ts';

// A year with a 29 February, for a birthday that doesn't say its own.
const LEAP_YEAR = 2000;

// A birthday as sent ("2001-02-28", or "--02-28" without the year: see isBirthday), written as this device writes
// dates. At noon, so no clock change moves it to another day.
export const birthdayText = (format: Pick<Format, 'date'>, birthday: string) => {
  const [day, month, year] = birthday.split('-').reverse();
  const at = new Date(Number(year) || LEAP_YEAR, Number(month) - 1, Number(day), 12).getTime();

  return format.date(at, Boolean(year));
};

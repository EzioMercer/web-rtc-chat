// The letters a pattern understands (see readPattern).
export enum Token {
  Year4,
  Year2,
  MonthLong,
  MonthShort,
  Month2,
  Month,
  Day2,
  Day,
  WeekdayLong,
  WeekdayShort,
  Hour24Padded,
  Hour24,
  Hour12Padded,
  Hour12,
  Minute,
  DayPeriod,
}

// A pattern read into pieces: letters to fill, and text kept as it is.
export type PatternPart = { token: Token } | { text: string };

// Writes numbers, sizes, durations, times and dates the way this device is set (see makeFormat).
export type Format = {
  language: string;
  number: (value: number) => string;
  bytes: (bytes: number) => string;
  // A distance in metres: "850 m", "3.2 km", "9,012 km".
  distance: (meters: number) => string;
  // 75000 -> "1:15".
  duration: (ms: number) => string;
  time: (at: number) => string;
  date: (at: number, withYear: boolean) => string;
  // A moment written by a pattern (see readPattern), with this device's digits: the Formats window's samples.
  pattern: (at: number, pattern: string) => string;
  // A month's name on its own (0: January), as a list of months shows it.
  month: (index: number) => string;
  // A year on its own: "2026" (never grouped as a number would be).
  year: (value: number) => string;
  // A month and its year as a calendar's title: "December 2026" (month 0: January).
  monthYear: (year: number, month: number) => string;
  // A weekday's name (0: Sunday), with a capital: short, as a calendar's columns are named, or whole.
  weekday: (index: number, long?: boolean) => string;
  // The weekday this device's weeks start on (0: Sunday; see Formats.weekStart), a calendar's first column.
  firstWeekday: number;
  // A day above its messages, with a capital: Today, Yesterday, the weekday within the last week, then the date (its
  // year only if it isn't this year). `today` is the start of today (see startOfDay).
  day: (at: number, today: number) => string;
  // The start of a moment's day where the device is (see startOfDay): new with each Format, so what is grouped by day
  // follows the device to another time zone.
  startOfDay: (at: number) => number;
  // The same of its month (see periodStart).
  startOfMonth: (at: number) => number;
};

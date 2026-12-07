import { DateFormat, Digits, type Formats, TimeFormat, WeekStart } from '../settings/types.ts';

// What a new device uses: everything as the device and the app's language do.
export const DEFAULT_FORMATS: Formats = {
  time: TimeFormat.Auto,
  timePattern: 'HH:mm',
  date: DateFormat.Auto,
  datePattern: 'DD.MM.YYYY',
  digits: Digits.Auto,
  weekStart: WeekStart.Auto,
};

// The weekday each chosen week start is (0: Sunday); Auto asks the device's region (see firstWeekday).
export const WEEK_STARTS: Partial<Record<WeekStart, number>> = {
  [WeekStart.Monday]: 1,
  [WeekStart.Sunday]: 0,
  [WeekStart.Saturday]: 6,
};

// The patterns behind the ready-made time choices (see readPattern for the letters).
export const TIME_PATTERNS: Partial<Record<TimeFormat, string>> = {
  [TimeFormat.H24]: 'HH:mm',
  [TimeFormat.H12]: 'h:mm a',
  [TimeFormat.H12Padded]: 'hh:mm a',
};

// The patterns behind the ready-made date choices.
export const DATE_PATTERNS: Partial<Record<DateFormat, string>> = {
  [DateFormat.DayMonthYear]: 'D MMMM YYYY',
  [DateFormat.MonthDayYear]: 'MMMM D, YYYY',
  [DateFormat.YearMonthDay]: 'YYYY MMMM D',
};

// The app's languages that have digits of their own (Intl's numbering system names), for the Digits choice.
export const NATIVE_DIGITS: Record<string, string> = {
  ar: 'arab',
  bn: 'beng',
  hi: 'deva',
};

// The longest custom patterns accepted: "hh:mm a" and "EEEE, DD. MMMM YYYY" fit with room to spare.
export const MAX_TIME_PATTERN = 12;
export const MAX_DATE_PATTERN = 24;

// What a custom pattern may have between its letters (checkPattern): nothing that can spell a word.
export const PATTERN_SEPARATORS = ' .,:-/';

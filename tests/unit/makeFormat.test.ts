import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeFormat } from '../../src/core/format/makeFormat.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';
import { DateFormat, Digits, TimeFormat, WeekStart } from '../../src/core/settings/types.ts';

const formats = DEFAULT_SETTINGS.formats;
// 2026-12-15 10:03 here.
const AT = new Date(2026, 11, 15, 10, 3).getTime();
const DAY = 24 * 60 * 60 * 1000;

// Counts the formatters made from here on (as constructors: `new` needs a real class).
const countMade = () => {
  const made = { count: 0 };

  (['NumberFormat', 'DateTimeFormat', 'RelativeTimeFormat'] as const).forEach((name) => {
    const real = Intl[name] as new (...args: never[]) => object;

    vi.stubGlobal('Intl', Object.create(Intl, {
      [name]: {
        value: class extends real {
          constructor(...args: never[]) {
            super(...args);
            made.count += 1;
          }
        },
      },
    }));
  });

  return made;
};

describe('makeFormat', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes no formatter before one is needed, and each only once', () => {
    const made = countMade();
    const format = makeFormat('en', { ...formats, time: TimeFormat.H24 });

    expect(made.count).toBe(0);
    expect(format.time(AT)).toBe('10:03');

    const first = made.count;

    expect(first).toBeGreaterThan(0);

    for (let i = 0; i < 100; i += 1) {
      format.time(AT + i * 60_000);
    }

    expect(made.count).toBe(first);
  });

  it('writes times, dates, sizes and durations as the formats say', () => {
    const own = makeFormat('en', {
      ...formats,
      time: TimeFormat.H12Padded,
      date: DateFormat.YearMonthDay,
      digits: Digits.Latin,
      weekStart: WeekStart.Sunday,
    });

    expect(own.time(AT)).toBe('10:03 AM');
    expect(own.date(AT, true)).toBe('2026 December 15');
    expect(own.date(AT, false)).toBe('December 15');
    expect(own.bytes(1536)).toBe('1.5 kB');
    expect(own.bytes(12)).toBe('12 byte');
    expect(own.duration(75_000)).toBe('1:15');
    expect(own.number(1234.5)).toBe('1,234.5');
    expect(own.year(2026)).toBe('2026');
    expect(own.monthYear(2026, 1)).toBe('February 2026');
    expect(own.firstWeekday).toBe(0);
  });

  it('names the days near today', () => {
    const own = makeFormat('en', formats);
    const today = own.startOfDay(AT);

    expect(own.day(AT, today)).toBe('Today');
    expect(own.day(AT - DAY, today)).toBe('Yesterday');
    expect(own.day(AT - 3 * DAY, today)).toBe('Saturday');
    expect(own.startOfDay(AT)).toBe(new Date(2026, 11, 15).getTime());
  });
});

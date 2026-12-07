import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Period } from '../../src/utils/Period.ts';
import { periodAfter } from '../../src/utils/periodAfter.ts';
import { periodStart } from '../../src/utils/periodStart.ts';

// Berlin moves its clocks on 29 March and 25 October 2026: those days are 23 and 25 hours long.
const zone = process.env.TZ;

const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();

beforeAll(() => {
  process.env.TZ = 'Europe/Berlin';
});

afterAll(() => {
  process.env.TZ = zone;
});

describe('periodStart', () => {
  it('finds the day, month and year a time falls in', () => {
    const at = local(2026, 8, 7, 15);

    expect(periodStart(at, Period.Day)).toBe(local(2026, 8, 7));
    expect(periodStart(at, Period.Month)).toBe(local(2026, 8, 1));
    expect(periodStart(at, Period.Year)).toBe(local(2026, 1, 1));
  });
});

describe('periodAfter', () => {
  it('steps to the next midnight over a clock change', () => {
    expect(local(2026, 3, 30) - local(2026, 3, 29)).toBe(23 * 3600_000);
    expect(periodAfter(local(2026, 3, 29, 1), Period.Day)).toBe(local(2026, 3, 30));
    expect(periodAfter(local(2026, 10, 25, 23), Period.Day)).toBe(local(2026, 10, 26));
  });

  it('steps to the next month and year, also at their ends', () => {
    expect(periodAfter(local(2026, 1, 31, 12), Period.Month)).toBe(local(2026, 2, 1));
    expect(periodAfter(local(2026, 12, 31, 23), Period.Month)).toBe(local(2027, 1, 1));
    expect(periodAfter(local(2024, 2, 29), Period.Year)).toBe(local(2025, 1, 1));
  });
});

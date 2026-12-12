import { describe, expect, it } from 'vitest';
import { clockOffText } from '../../src/features/app/ClockNotice/clockOffText.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe('clockOffText', () => {
  it('says the difference in the largest unit that fits, either way', () => {
    expect(clockOffText(2 * MINUTE)).toEqual({ key: 'clock.minutes', values: { count: 2 } });
    expect(clockOffText(-3.4 * MINUTE)).toEqual({ key: 'clock.minutes', values: { count: 3 } });
    expect(clockOffText(20_000)).toEqual({ key: 'clock.minutes', values: { count: 1 } });
    expect(clockOffText(59.6 * MINUTE)).toEqual({ key: 'clock.hours', values: { count: 1 } });
    expect(clockOffText(HOUR)).toEqual({ key: 'clock.hours', values: { count: 1 } });
    expect(clockOffText(-47 * HOUR)).toEqual({ key: 'clock.hours', values: { count: 47 } });
    expect(clockOffText(47.6 * HOUR)).toEqual({ key: 'clock.days', values: { count: 2 } });
    expect(clockOffText(48 * HOUR)).toEqual({ key: 'clock.days', values: { count: 2 } });
    expect(clockOffText(365 * 24 * HOUR)).toEqual({ key: 'clock.days', values: { count: 365 } });
  });
});

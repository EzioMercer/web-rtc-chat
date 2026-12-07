import { describe, expect, it } from 'vitest';
import { firstWeekday } from '../../src/core/format/firstWeekday.ts';

describe('firstWeekday', () => {
  it('starts weeks where the region does', () => {
    expect(firstWeekday('en-US')).toBe(0);
    expect(firstWeekday('en-GB')).toBe(1);
    expect(firstWeekday('ru')).toBe(1);
    expect(firstWeekday('ar-EG')).toBe(6);
  });

  it('falls back to Monday for what it can\'t read', () => {
    expect(firstWeekday('not a language')).toBe(1);
  });
});

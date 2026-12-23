import { describe, expect, it } from 'vitest';
import { nextByArrow } from '../../src/utils/nextByArrow.ts';

// Items of 10 x 10 in rows of three, in reading order; from right to left in Arabic.
const grid = (count: number, rtl = false) => Array.from({ length: count }, (_, i) => {
  const column = rtl ? 2 - i % 3 : i % 3;
  const left = column * 10;
  const top = Math.floor(i / 3) * 10;

  return { left, right: left + 10, top, bottom: top + 10 };
});

describe('nextByArrow', () => {
  it('goes to the side, and on into the next row', () => {
    expect(nextByArrow(grid(7), 0, 'ArrowRight', false)).toBe(1);
    expect(nextByArrow(grid(7), 2, 'ArrowRight', false)).toBe(3);
    expect(nextByArrow(grid(7), 3, 'ArrowLeft', false)).toBe(2);
    expect(nextByArrow(grid(7), 6, 'ArrowRight', false)).toBeNull();
    expect(nextByArrow(grid(7), 0, 'ArrowLeft', false)).toBeNull();
  });

  it('turns round from right to left', () => {
    expect(nextByArrow(grid(7, true), 0, 'ArrowLeft', true)).toBe(1);
    expect(nextByArrow(grid(7, true), 1, 'ArrowRight', true)).toBe(0);
    expect(nextByArrow(grid(7, true), 1, 'ArrowDown', true)).toBe(4);
  });

  it('goes straight up and down, to the nearest where nothing is straight', () => {
    expect(nextByArrow(grid(7), 1, 'ArrowDown', false)).toBe(4);
    expect(nextByArrow(grid(7), 5, 'ArrowUp', false)).toBe(2);
    expect(nextByArrow(grid(7), 5, 'ArrowDown', false)).toBe(6);
    expect(nextByArrow(grid(7), 1, 'ArrowUp', false)).toBeNull();
    expect(nextByArrow(grid(7), 6, 'ArrowDown', false)).toBeNull();
  });

  it('skips a row with nothing in it (days that can\'t be chosen)', () => {
    const all = grid(9);

    expect(nextByArrow([all[1], all[7]], 0, 'ArrowDown', false)).toBe(1);
  });

  it('knows Home and End, and leaves other keys alone', () => {
    expect(nextByArrow(grid(7), 4, 'Home', false)).toBe(0);
    expect(nextByArrow(grid(7), 4, 'End', false)).toBe(6);
    expect(nextByArrow(grid(7), 4, 'Enter', false)).toBeNull();
    expect(nextByArrow([], -1, 'Home', false)).toBeNull();
    expect(nextByArrow(grid(3), -1, 'ArrowDown', false)).toBeNull();
  });
});

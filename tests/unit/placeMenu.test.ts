import { describe, expect, it } from 'vitest';
import { placeMenu } from '../../src/ui/Menu/placeMenu.ts';

const VIEW = { left: 0, top: 0, right: 390, bottom: 800 };
const SIZE = { width: 200, height: 300 };

const box = (left: number, top: number, width: number, height: number) => (
  { left, top, right: left + width, bottom: top + height });

const place = (given: Partial<Parameters<typeof placeMenu>[0]>) => placeMenu({
  anchor: box(20, 100, 150, 40),
  at: null,
  size: SIZE,
  view: VIEW,
  toRight: false,
  ...given,
});

describe('placeMenu', () => {
  it('opens under what it belongs to, on its side', () => {
    expect(place({})).toMatchObject({ left: 20, top: 144 });
    expect(place({ anchor: box(220, 100, 150, 40), toRight: true })).toMatchObject({ left: 170, top: 144 });
  });

  it('goes above it where there is no room under it', () => {
    expect(place({ anchor: box(20, 600, 150, 40) }).top).toBe(600 - 4 - 300);
  });

  it('stays inside the window at the sides', () => {
    expect(place({ anchor: box(300, 100, 80, 40) }).left).toBe(390 - 8 - 200);
    expect(place({ anchor: box(0, 100, 60, 40), toRight: true }).left).toBe(8);
  });

  it('stays clear of the finger on a message with no room under or above it', () => {
    const tall = box(20, -200, 300, 1200);

    expect(place({ anchor: tall, at: { x: 100, y: 300 } }).top).toBe(312);
    expect(place({ anchor: tall, at: { x: 100, y: 600 } }).top).toBe(588 - 300);
  });

  it('takes the most room there is, and scrolls, where nothing has enough', () => {
    const low = { ...VIEW, bottom: 400 };
    const spot = place({ view: low, anchor: box(20, 150, 300, 40) });

    expect(spot.top).toBe(194);
    expect(spot.height).toBe(400 - 8 - 194);
  });

  it('stays in what a phone\'s keyboard leaves of the window', () => {
    const { top } = place({ view: { ...VIEW, bottom: 420 }, anchor: box(20, 360, 150, 40) });

    expect(top).toBe(360 - 4 - 300);
  });
});

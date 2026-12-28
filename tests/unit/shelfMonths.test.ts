import { describe, expect, it } from 'vitest';
import { type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { shelfMonths } from '../../src/features/contacts/ContactShelf/shelfMonths.ts';
import { skippedBefore } from '../../src/features/contacts/ContactShelf/skippedBefore.ts';
import { shelfFrom } from '../../src/store/chat/shelfFrom.ts';
import { shelfUpTo } from '../../src/store/chat/shelfUpTo.ts';
import { Period } from '../../src/utils/Period.ts';
import { periodStart } from '../../src/utils/periodStart.ts';

const link = (id: string, at: number): Message => ({
  kind: MessageKind.Text,
  id,
  from: MessageAuthor.Peer,
  text: 'www.test.org',
  at,
});

const startOfMonth = (at: number) => periodStart(at, Period.Month);

const on = (month: number, day: number) => new Date(2026, month - 1, day, 12).getTime();

// The newest first, as a list is drawn.
const LIST = [link('e', on(8, 2)), link('d', on(8, 1)), link('c', on(5, 31)), link('b', on(5, 2)), link('a', on(5, 1))];

const months = shelfMonths(LIST, startOfMonth);

describe('shelfMonths', () => {
  it('puts a list\'s messages under their months, leaving out those with none', () => {
    expect(months.map(({ start, messages }) => [start, messages.map(({ id }) => id).join('')])).toEqual([
      [startOfMonth(on(8, 1)), 'ed'],
      [startOfMonth(on(5, 1)), 'cba'],
    ]);
    expect(shelfMonths([], startOfMonth)).toEqual([]);
  });
});

describe('skippedBefore', () => {
  it('counts what stands before a message in its month, drawn or not', () => {
    expect(LIST.map((_, index) => skippedBefore(months, index, 0))).toEqual([0, 1, 0, 1, 2]);
    // Seven of the first month's aren't drawn.
    expect(LIST.map((_, index) => skippedBefore(months, index, 7))).toEqual([7, 8, 0, 1, 2]);
  });
});

describe('the part of a list', () => {
  // Two sent together have the same time.
  const loaded = [link('a', 1), link('b', 2), link('c', 2), link('d', 5)];

  it('starts and ends at its messages, not at others of their time', () => {
    expect(shelfFrom(loaded, { id: 'c', at: 2 })).toBe(2);
    expect(shelfUpTo(loaded, { id: 'b', at: 2 })).toBe(2);
  });

  it('starts and ends by their time once they are gone', () => {
    expect(shelfFrom(loaded, { id: 'gone', at: 2 })).toBe(1);
    expect(shelfFrom(loaded, { id: 'gone', at: 3 })).toBe(3);
    expect(shelfFrom(loaded, { id: 'gone', at: 9 })).toBe(4);
    expect(shelfUpTo(loaded, { id: 'gone', at: 2 })).toBe(3);
    expect(shelfUpTo(loaded, { id: 'gone', at: 0 })).toBe(0);
    expect(shelfUpTo(loaded, { id: 'gone', at: 9 })).toBe(4);
  });
});

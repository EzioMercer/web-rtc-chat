import { describe, expect, it } from 'vitest';
import { applyEdit } from '../../src/core/chat/applyEdit.ts';
import { makeEdit } from '../../src/core/chat/makeEdit.ts';
import { movePart } from '../../src/core/chat/movePart.ts';
import type { ReplyPart } from '../../src/core/chat/types.ts';

const roundTrip = (before: string, after: string) => applyEdit(before, makeEdit(before, after));

describe('makeEdit and applyEdit', () => {
  it('nothing changed: no changes', () => {
    expect(makeEdit('Hello!', 'Hello!')).toEqual([]);
  });

  it('a word added in the middle is one change', () => {
    expect(makeEdit('Hello!', 'Hello my friend!')).toEqual([{ at: 5, cut: '', add: ' my friend' }]);
  });

  it('a changed word cuts the old one and adds the new one', () => {
    expect(makeEdit('Meet at 5 near the park', 'Meet at 6 near the park')).toEqual([{ at: 8, cut: '5', add: '6' }]);
  });

  it('of identical words next to a change, the first is kept', () => {
    expect(makeEdit('buy milk', 'buy milk milk')).toEqual([{ at: 8, cut: '', add: ' milk' }]);
  });

  it('changes far apart stay apart', () => {
    const changes = makeEdit('one two three four five', 'zero two three four six');

    expect(changes).toEqual([{ at: 0, cut: 'one', add: 'zero' }, { at: 19, cut: 'five', add: 'six' }]);
  });

  it('applying gives the new text, for all kinds of edits', () => {
    const pairs = [
      ['Hello!', 'Hello my friend!'],
      ['a b c d e', 'e d c b a'],
      ['Привет, мир', 'Привет, прекрасный мир!'],
      ['مرحبا بالعالم', 'مرحبا يا عالم'],
      ['emoji 👍🏽 here', 'emoji 👎 there'],
      ['line one\nline two', 'line one\n\nline two and three'],
      ['x', 'completely different words'],
      ['  spaces  ', 'spaces'],
    ];

    pairs.forEach(([before, after]) => expect(roundTrip(before, after)).toBe(after));
  });

  it('a whole rewrite of a long text past the comparison limit is one change, still right', () => {
    const before = Array.from({ length: 3000 }, (_, i) => `w${i}`).join(' ');
    const after = Array.from({ length: 3000 }, (_, i) => `v${i}`).join(' ');
    const changes = makeEdit(before, after);

    expect(changes).toHaveLength(1);
    expect(applyEdit(before, changes)).toBe(after);
  });

  it('changes that do not fit the text are refused', () => {
    expect(applyEdit('Hello!', [{ at: 0, cut: 'Bye', add: 'Hi' }])).toBeNull();
    expect(applyEdit('Hello!', [{ at: 9, cut: 'x', add: '' }])).toBeNull();
    expect(applyEdit('Hello!', [{ at: 3, cut: '', add: 'a' }, { at: 1, cut: '', add: 'b' }])).toBeNull();
    expect(applyEdit('Hello!', [{ at: 0, cut: 'Hel', add: '' }, { at: 2, cut: 'llo', add: '' }])).toBeNull();
  });
});

describe('movePart', () => {
  const PARK = 'Meet at 5 near the park';
  const near = { text: 'near the park', at: 10 };

  const moved = (after: string, part: ReplyPart = near, before = PARK) => movePart(part, makeEdit(before, after));

  it('words added before move it', () => {
    expect(moved('Meet tomorrow at 5 near the park')).toEqual({ text: 'near the park', at: 19 });
  });

  it('words added after leave it', () => {
    expect(moved('Meet at 5 near the park, ok?')).toEqual(near);
  });

  it('a change inside the words takes the place away, the words stay', () => {
    expect(moved('Meet at 5 near the big park')).toEqual({ text: 'near the park' });
  });

  it('a change right at its start moves it, right at its end leaves it', () => {
    expect(moved('Hello my friend!', { text: '!', at: 5 }, 'Hello!')).toEqual({ text: '!', at: 15 });
    expect(moved('Hello my friend!', { text: 'Hello', at: 0 }, 'Hello!')).toEqual({ text: 'Hello', at: 0 });
  });

  it('cutting words before it moves it back', () => {
    expect(moved('Meet near the park')).toEqual({ text: 'near the park', at: 5 });
  });

  it('of identical words, the first stays the one answered', () => {
    expect(moved('buy milk milk', { text: 'milk', at: 4 }, 'buy milk')).toEqual({ text: 'milk', at: 4 });
  });

  it('a part already without a place stays so', () => {
    expect(moved('Meet tomorrow at 5 near the park', { text: 'near the park' })).toEqual({ text: 'near the park' });
  });

  it('the place it gets always holds its words', () => {
    const edits = ['Meet tomorrow at 5 near the park', 'So: meet at 5 near the park!', 'Meet near the park at 5'];

    edits.forEach((after) => {
      const part = moved(after);

      if (part.at !== undefined) {
        expect(after.startsWith(part.text, part.at)).toBe(true);
      }
    });
  });
});

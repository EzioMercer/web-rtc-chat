import { describe, expect, it } from 'vitest';
import { type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { askedPieces } from '../../src/core/search/askedPieces.ts';
import { groupOf } from '../../src/core/search/groupOf.ts';
import { nearestOf } from '../../src/core/search/nearestOf.ts';
import { nearMatch } from '../../src/core/search/nearMatch.ts';
import { pointsOf } from '../../src/core/search/pointsOf.ts';
import { wordsIn } from '../../src/core/search/wordsIn.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';

const points = (text: string, typed: string, whole?: boolean[]) => {
  const pieces = askedPieces(typed);

  return pointsOf(text, wordsIn(text), pieces, whole ?? pieces.map(() => true));
};

describe('the points of a message found', () => {
  it.each([
    // Order and distance, whole words before begun ones.
    ['meet tom', 'Meet Tom at six', 0],
    ['meet tom', 'Let us meet with Tom', 1],
    ['meet tom', 'Meeting Tom at six', 2.5],
    ['meet tom', 'Meeting tomorrow', 5],
    ['meet tom', 'Meet me at the old station, Tom', 5],
    ['meet tom', 'Meet me at the old station tomorrow', 7.5],
    ['meet tom', 'The meeting is moved to tomorrow, 11:00', 8],
    ['meet tom', 'I meet a lot of new people here every single week but never Tom', 9],
    ['meet tom', 'Tom, meet Anna', 10],
    ['meet tom', 'Sure, tomorrow we meet at the station then', 13.5],
    ['meet tom', 'My sister Tomris wants to meet you too', 14.5],
    ['meet tom', 'Tomorrow I am going to the city with my sister to meet her', 21.5],
    ['meet tom', 'Meet Anna', null],
    // The place that fits best counts.
    ['meet tom', 'Tomorrow? No, meet me and meet Tom', 0],
    // One word.
    ['me', 'Tell me', 0],
    ['me', 'Buy meat', 5],
    // Several, on average.
    ['buy tom meat', 'Buy Tom meat', 0],
    ['buy tom meat', 'Buy tomatoes, meat and bread', 5 / 3],
    ['buy tom meat', 'Buy some fresh tomatoes and meat', 1.5 + 5 / 3],
    ['buy tom meat', 'Buy meat and tomatoes', 6.5 + 5 / 3],
    ['buy tom meat', 'The meat and tomatoes I had to buy', 12 + 5 / 3],
    // Accents only when they were typed.
    ['ещё', 'Ещё раз', 0],
    ['ещё', 'Еще раз', 1],
    ['еще', 'Ещё раз', 0],
    ['schön', 'Das ist schon da', 1],
    ['schon', 'Das ist schön', 0],
    ['mein schön', 'mein schon', 0.5],
    ['ılık', 'ılık su', 0],
    ['ılık', 'ilik su', 1],
    ['café', 'cafés', 5],
    ['café', 'cafes', 6],
    // Case and another shape of a letter are never a mistake.
    ['İSTANBUL', 'istanbul', 0],
    ['カタカナ', 'かたかな', 0],
    // Pieces of several words.
    ['10:30 tom', 'At 10:30 Tom comes', 0],
    ['10:30 tom', 'At 10:30 or later Tom comes', 2],
    ['tom 10:30', 'At 10:30 Tom comes', 10],
    ['明天 见面', '我们明天见面吧', 0],
    ['明天 见面', '我们见面明天吧', 10],
    ['明天 见面', '明天我们见面', 2],
    // The same word can't stand for two.
    ['me me', 'Tell me, me first', 0],
    ['me me', 'Tell me', 19],
  ])('"%s" in "%s": %s', (typed, text, expected) => {
    const got = points(text, typed);

    if (expected === null) {
      expect(got).toBeNull();
    } else {
      expect(got).toBeCloseTo(expected, 9);
    }
  });

  it('have none for a word only begun when no message has it whole', () => {
    expect(points('Meeting tomorrow', 'meeting tomo', [true, false])).toBe(0);
    expect(points('The meeting is tomorrow', 'meeting tomo', [true, false])).toBe(1);
  });

  it('put messages in five groups', () => {
    expect([0, 0.5, 4.9, 5, 9.9, 10, 14.9, 15, 28].map(groupOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('a search of messages in memory', () => {
  const messages = (...texts: string[]) => texts.map((text, i) => ({
    chat: 'anna',
    message: { kind: MessageKind.Text, id: `${i}`, from: MessageAuthor.Me, text, at: 1_000 - i } as Message,
  }));

  const find = async (typed: string, limit: number, ...texts: string[]) => {
    const { signal } = new AbortController();

    return (await nearestOf(messages(...texts), typed, SearchScope.All, limit, signal)).map(({ text }) => text);
  };

  it('gives the best first, of those alike the newest', async () => {
    const texts = ['Tom, meet Anna', 'Meet with Tom', 'Buy milk', 'Meet Tom', 'Meet my Tom', 'Now meet Tom'];
    const best = ['Meet Tom', 'Now meet Tom', 'Meet with Tom', 'Meet my Tom', 'Tom, meet Anna'];

    expect(await find('meet tom', 50, ...texts)).toEqual(best);
    expect(await find('meet tom', 3, ...texts)).toEqual(best.slice(0, 3));
    expect(await find(' ,', 3, ...texts)).toEqual([]);
  });

  it('counts a word begun only when another message has it whole', async () => {
    expect(await find('me', 50, 'meat', 'milk', 'tell me')).toEqual(['tell me', 'meat']);
    expect(await find('mea', 50, 'meat', 'milk', 'meal')).toEqual(['meat', 'meal']);
  });
});

describe('what SQLite is asked for the near ones', () => {
  it('two pieces that follow one another near each other', () => {
    expect(nearMatch(askedPieces('meet tom'))).toBe('NEAR("meet" * "tom" *, 4)');
    expect(nearMatch(askedPieces('at 10:30 tom'))).toBe(
      '(NEAR("at" * "10 30" *, 4) OR NEAR("10 30" * "tom" *, 4)) AND "at" * AND "10 30" * AND "tom" *',
    );
  });
});

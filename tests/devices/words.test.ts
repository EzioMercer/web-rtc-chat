import { describe, expect, it } from 'vitest';
import type { Message } from '../../src/core/chat/types.ts';
import { nearestOf } from '../../src/core/search/nearestOf.ts';
import type { Found } from '../../src/core/search/types.ts';
import { type Change, ChangeType, type MessageRow } from '../../src/core/storage/engineTypes.ts';
import { SqliteOp } from '../../src/core/storage/sqliteTypes.ts';
import { createStore } from './harness/createStore.ts';
import { textRow } from './harness/textRow.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';

const KEY = '7'.repeat(64);

const put = (chat: string, ...rows: MessageRow[]): Change => ({ type: ChangeType.PutMessages, chat, rows });

describe('the order of what is found', () => {
  it('is the messages\' times, in whatever order they were saved', async () => {
    const { write, search } = await createStore(KEY);

    const ids = async () => (await search('apple')).map(({ id }) => id);

    await write(put('anna', textRow('monday', 1, 'apple'), textRow('friday', 5, 'apple')));
    await write(put('boris', textRow('tuesday', 2, 'apple'), textRow('thursday', 4, 'apple')));
    await write(put('carl', textRow('wednesday', 3, 'apple')));
    expect(await ids()).toEqual(['friday', 'thursday', 'wednesday', 'tuesday', 'monday']);

    // A message sent again gets another time, one edited keeps its own.
    await write(put('anna', { ...textRow('monday', 6, 'apple') }));
    await write(put('boris', { ...textRow('tuesday', 2, 'an apple, edited') }));
    expect(await ids()).toEqual(['monday', 'friday', 'thursday', 'wednesday', 'tuesday']);
  });

  it('tells apart the messages of one moment, however many', async () => {
    const { write, search } = await createStore(KEY);
    const at = textRow('', 10, '').at;
    const same = Array.from({ length: 2_100 }, (_, i) => ({ ...textRow(`m${i}`, i, `apple ${i}`), at }));

    await write(put('anna', textRow('before', 9, 'apple')));
    await write(put('boris', textRow('after', 11, 'apple'), textRow('later', 50, 'apple')));
    await write(put('carl', ...same));

    const found = (await search('apple', 5_000)).map(({ id }) => id);

    expect(new Set(found).size).toBe(2_103);
    expect(found[0]).toBe('later');
    expect(found.at(-1)).toBe('before');
    expect(found.filter(id => id.startsWith('m')).reverse()).toEqual(same.map(({ id }) => id));

    // Every one of them can still be changed and deleted.
    await write(put('carl', ...same.map(row => ({ ...row, at: at + 100 }))));
    expect(await search('apple', 5_000)).toHaveLength(2_103);
    await write({ type: ChangeType.DeleteChat, chat: 'carl' });
    expect((await search('apple')).map(({ id }) => id)).toEqual(['later', 'after', 'before']);
  });
});

describe('what is found first', () => {
  // The same numbers each time.
  const dice = (seed: number) => {
    let last = seed;

    return (sides: number) => {
      last = (Math.imul(last, 1_664_525) + 1_013_904_223) >>> 0;

      return Math.floor(last / 2 ** 32 * sides);
    };
  };

  it('is what reading every message would give', async () => {
    const { write, search } = await createStore(KEY);
    const roll = dice(5);
    // Few words, so all their orders and distances happen; the last ones are nowhere whole but as beginnings.
    const vocabulary = 'me meet meeting tom Tomás tomorrow at 10:30 明天 见 café cafe so x y z kitablar'.split(' ');

    const words = (most: number) => Array.from({ length: 1 + roll(most) }, () => vocabulary[roll(vocabulary.length)]);

    // More than are read at once, so every way of asking is taken.
    const rows = Array.from({ length: 2_500 }, (_, i) => textRow(`m${i}`, i, words(i % 9 ? 8 : 60).join(' ')));
    const messages = rows.map(({ data }) => ({ chat: 'anna', message: JSON.parse(data) as Message })).reverse();

    await write(put('anna', ...rows));

    const typed = ['me', 'kit', 'café', 'cafe', '明', 'x y z', 'meeting kit', 'kit meeting', 'café 明天 10:30', 'me me'];

    while (typed.length < 70) {
      const some = words(4);
      const last = some[some.length - 1];

      typed.push([...some.slice(0, -1), last.slice(0, 1 + roll(last.length))].join(' '));
    }

    for (const one of typed) {
      const wanted = (await nearestOf(messages, one, SearchScope.All, rows.length, new AbortController().signal))
        .map(({ id, group }) => `${id} ${group}`);

      for (const limit of [1, 7, 50, 300, 700, 1_500, rows.length]) {
        const found = await search(one, limit);

        expect(found.map(({ id, group }) => `${id} ${group}`), `"${one}", ${limit}`).toEqual(wanted.slice(0, limit));
      }
    }
  });

  it('is as old as it has to be', async () => {
    const { write, search } = await createStore(KEY);

    await write(put(
      'anna',
      textRow('whole', 1, 'zalpha zbeta'),
      textRow('apart', 2, 'zalpha and then zbeta'),
      ...Array.from({ length: 3_000 }, (_, i) => textRow(`m${i}`, 10 + i, `zbetas are ${i} not zalpha`)),
    ));

    expect((await search('zalpha zbeta', 4)).map(({ id }) => id)).toEqual(['whole', 'apart', 'm2999', 'm2998']);
  });
});

describe('a long search', () => {
  // Every message has both words, the other way round: all of them have to be read.
  const COUNT = 9_000;

  const createLong = async () => {
    const store = await createStore(KEY);

    const rows = Array.from({ length: COUNT }, (_, i) => textRow(`m${i}`, i, `zbeta ${i} zalpha`));

    await store.write(put('anna', ...rows));

    const search = { op: SqliteOp.Search, typed: 'zalpha zbeta', scope: SearchScope.All, limit: 50 } as const;

    return { ...store, begin: () => store.start(search) };
  };

  it('lets what is saved and read meanwhile go first, and finds the rest as it was', async () => {
    const { begin, start } = await createLong();
    const searching = begin();

    const saving = start({
      op: SqliteOp.Write,
      changes: [put('boris', textRow('late', COUNT, 'zalpha zbeta')), { type: ChangeType.DeleteChat, chat: 'carl' }],
    });

    await saving.over();
    expect(searching.isOver()).toBe(false);

    const deleting = start({ op: SqliteOp.Write, changes: [
      { type: ChangeType.DeleteMessages, chat: 'anna', ids: Array.from({ length: 1_000 }, (_, i) => `m${i}`) },
    ] });

    await deleting.over();
    expect(searching.isOver()).toBe(false);

    const found = await searching.over() as Found[];

    expect(found.map(({ id }) => id).filter(id => id !== 'late').slice(0, 49))
      .toEqual(Array.from({ length: 49 }, (_, i) => `m${COUNT - 1 - i}`));
  });

  it('stops when nobody waits for it, and the next one starts', async () => {
    const { begin, search } = await createLong();
    const first = begin();
    const second = begin();

    first.stop();

    expect(await first.over()).toEqual([]);
    expect(second.isOver()).toBe(false);
    second.stop();
    // Stopping what is over, or was never there, does nothing.
    first.stop();
    expect((await search('zbeta 17', 5)).map(({ id }) => id)).toEqual(['m17', 'm1799', 'm1798', 'm1797', 'm1796']);
    expect(await second.over()).toEqual([]);
    expect(await search('zalpha zbeta', 50)).toHaveLength(50);
  });
});

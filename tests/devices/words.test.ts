import { describe, expect, it } from 'vitest';
import { type Change, ChangeType, type MessageRow } from '../../src/core/storage/engineTypes.ts';
import { createStore } from './harness/createStore.ts';
import { textRow } from './harness/textRow.ts';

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

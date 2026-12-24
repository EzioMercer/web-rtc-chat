import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fileIndex } from '../../src/core/history/fileIndex.ts';
import { restores } from '../../src/core/history/restores.ts';

const row = (id: string) => ({ id, hash: `h-${id}`, size: 10, count: 1 });

const clear = async () => {
  fileIndex.clear();
  // Nothing is still to come: all are forgotten.
  await restores.tidy();
};

describe('restores', () => {
  beforeEach(clear);
  afterEach(clear);

  it('lists only what is still to come, and no backup that is all here', () => {
    fileIndex.attach('a', 'm1', row('b1'), true);
    fileIndex.attach('a', 'm2', row('b2'), true);
    fileIndex.attach('a', 'm3', row('b3'), true);
    restores.add('one', { at: 1, contents: [[0, 'b1'], [1, 'b2']] });
    restores.add('two', { at: 2, contents: [[0, 'b3']] });
    expect([...restores.all().keys()]).toEqual(['one', 'two']);

    fileIndex.detach('a', 'm2');
    fileIndex.detach('a', 'm3');
    expect([...restores.all()]).toEqual([['one', { at: 1, contents: [[0, 'b1']] }]]);
    expect(restores.get('two')).toBeUndefined();
  });

  it('keeps what other chats still wait for when the same backup is restored again', () => {
    fileIndex.attach('a', 'm1', row('b1'), true);
    restores.add('one', { at: 1, contents: [[0, 'b1']] });
    fileIndex.attach('b', 'm2', row('b2'), true);
    restores.add('one', { at: 1, map: true, contents: [[0, 'b2']] });
    expect(restores.get('one')).toEqual({ at: 1, map: true, contents: [[0, 'b1'], [0, 'b2']] });
  });
});

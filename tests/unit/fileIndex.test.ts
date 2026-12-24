import { beforeEach, describe, expect, it } from 'vitest';
import { detachFiles } from '../../src/core/history/detachFiles.ts';
import { fileIndex } from '../../src/core/history/fileIndex.ts';
import { ChangeType } from '../../src/core/storage/engineTypes.ts';

const row = (id: string, hash = `h-${id}`, size = 10) => ({ id, hash, size, count: 1 });

beforeEach(() => fileIndex.clear());

describe('fileIndex', () => {
  it('finds a message\'s content and content by fingerprint and size', () => {
    fileIndex.attach('a', 'm1', row('b1'));

    expect(fileIndex.of('a', 'm1')?.id).toBe('b1');
    expect(fileIndex.of('a', 'm2')).toBeUndefined();
    expect(fileIndex.of('b', 'm1')).toBeUndefined();
    expect(fileIndex.find('h-b1', 10)?.id).toBe('b1');
    expect(fileIndex.find('h-b1', 11)).toBeUndefined();
    expect(fileIndex.has('b1')).toBe(true);
  });

  it('knows which messages of a chat have a content', () => {
    fileIndex.attach('a', 'm1', row('b1'));
    fileIndex.attach('a', 'm2', row('b1'));
    fileIndex.attach('b', 'm3', row('b1'));
    fileIndex.attach('a', 'm4', row('b2'));

    expect(fileIndex.messagesWith('a', 'h-b1', 10).sort()).toEqual(['m1', 'm2']);
    expect(fileIndex.messagesWith('b', 'h-b1', 10)).toEqual(['m3']);
    expect(fileIndex.messagesWith('c', 'h-b1', 10)).toEqual([]);
    expect(fileIndex.filesOf('a').sort()).toEqual(['m1', 'm2', 'm4']);
  });

  it('a chat whose id starts like another\'s doesn\'t see its files', () => {
    fileIndex.attach('ab', 'm1', row('b1'));

    expect(fileIndex.messagesWith('a', 'h-b1', 10)).toEqual([]);
    expect(fileIndex.filesOf('a')).toEqual([]);
  });

  it('forgets content when the last message using it lets go', () => {
    fileIndex.attach('a', 'm1', row('b1'));
    fileIndex.attach('b', 'm2', row('b1'));

    expect(fileIndex.detach('a', 'm1')).toEqual({ blob: 'b1', unused: false });
    expect(fileIndex.find('h-b1', 10)?.id).toBe('b1');
    expect(fileIndex.detach('b', 'm2')).toEqual({ blob: 'b1', unused: true });
    expect(fileIndex.find('h-b1', 10)).toBeUndefined();
    expect(fileIndex.has('b1')).toBe(false);
    expect(fileIndex.filesOf('b')).toEqual([]);
    expect(fileIndex.detach('b', 'm2')).toBeUndefined();
  });

  it('content still to come from a backup is known, and never taken for one that is here', () => {
    fileIndex.attach('a', 'm1', row('b1'), true);
    fileIndex.attach('b', 'm2', row('b1'), true);

    expect(fileIndex.isAwaited('a', 'm1')).toBe(true);
    expect(fileIndex.toCome('b1')?.id).toBe('b1');
    expect(fileIndex.awaiting('h-b1', 10)).toEqual(['b1']);
    expect(fileIndex.of('a', 'm1')).toBeUndefined();
    expect(fileIndex.find('h-b1', 10)).toBeUndefined();
    expect(fileIndex.messagesWith('a', 'h-b1', 10)).toEqual([]);
    // Its message has a file all the same: Delete chat finds it.
    expect(fileIndex.filesOf('a')).toEqual(['m1']);
    expect(fileIndex.usersOf('b1')).toEqual([{ chat: 'a', id: 'm1' }, { chat: 'b', id: 'm2' }]);
    // The same content that is here already.
    fileIndex.attach('c', 'm3', row('b2', 'h-b1'));
    expect(fileIndex.find('h-b1', 10)?.id).toBe('b2');

    fileIndex.detach('a', 'm1');
    expect(fileIndex.toCome('b1')?.id).toBe('b1');
    fileIndex.detach('b', 'm2');
    expect(fileIndex.toCome('b1')).toBeUndefined();
    expect(fileIndex.isAwaited('b', 'm2')).toBe(false);
  });

  it('detachFiles deletes the rows of content no message uses any more', () => {
    fileIndex.attach('a', 'm1', row('b1'));
    fileIndex.attach('a', 'm2', row('b2'));
    fileIndex.attach('b', 'm3', row('b2'));

    const { changes, freed } = detachFiles('a', ['m1', 'm2', 'nope']);

    expect(freed).toEqual(['b1']);
    expect(changes).toEqual([
      { type: ChangeType.Detach, chat: 'a', message: 'm1' },
      { type: ChangeType.Detach, chat: 'a', message: 'm2' },
      { type: ChangeType.DeleteBlob, id: 'b1' },
    ]);
  });
});

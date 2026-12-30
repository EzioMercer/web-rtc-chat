import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attachWritten } from '../../src/core/history/attachWritten.ts';
import { ContentSink } from '../../src/core/history/ContentSink.ts';
import { createContentWriter } from '../../src/core/history/createContentWriter.ts';
import { fileIndex } from '../../src/core/history/fileIndex.ts';
import { historyState } from '../../src/core/history/historyState.ts';
import { isSaving } from '../../src/core/history/isSaving.ts';
import { removeLostContent } from '../../src/core/history/removeLostContent.ts';
import { saveFileBytes } from '../../src/core/history/saveFileBytes.ts';
import { type BlobRow, type Change, ChangeType, ValueName } from '../../src/core/storage/engineTypes.ts';

// The device: content by id, and the rows that name it.
const saved = vi.hoisted(() => ({
  content: new Set<string>(),
  rows: new Map<string, BlobRow>(),
  values: new Map<ValueName, string>(),
}));

vi.mock('../../src/core/history/isSaving.ts', () => ({ isSaving: vi.fn(() => true) }));
vi.mock('../../src/core/storage/data.ts', () => ({
  data: {
    blobs: () => Promise.resolve([...saved.rows.values()]),
    value: (name: ValueName) => Promise.resolve(saved.values.get(name) ?? null),
    write: (changes: Change[]) => {
      changes.forEach((change) => {
        if (change.type === ChangeType.PutBlob) {
          saved.rows.set(change.blob.id, change.blob);
        } else if (change.type === ChangeType.DeleteBlob) {
          saved.rows.delete(change.id);
        }
      });

      return Promise.resolve();
    },
  },
}));
vi.mock('../../src/core/storage/fileStore.ts', () => ({
  fileStore: {
    fingerprint: (file: Blob) => Promise.resolve(`hash of ${file.size}`),
    owners: () => Promise.resolve([...saved.content]),
    remove: (ids: string[]) => {
      ids.forEach(id => saved.content.delete(id));

      return Promise.resolve();
    },
    write: (id: string) => {
      saved.content.add(id);

      return Promise.resolve(1);
    },
    writePiece: (blob: string) => {
      saved.content.add(blob);

      return Promise.resolve();
    },
  },
}));

beforeEach(() => {
  saved.content.clear();
  saved.rows.clear();
  saved.values.clear();
  fileIndex.clear();
  historyState.loaded = true;
  vi.mocked(isSaving).mockReturnValue(true);
});

describe('removeLostContent', () => {
  it('deletes what no row names, and only that', async () => {
    saved.content.add('kept').add('lost');
    saved.rows.set('kept', { id: 'kept', size: 1, count: 1, hash: 'h' });
    await removeLostContent();
    expect([...saved.content]).toEqual(['kept']);
  });

  it('leaves the files that write out speech, which no message names', async () => {
    saved.content.add('model').add('lost');
    saved.values.set(ValueName.SpeechModels, JSON.stringify({
      files: { 'tr-az.tzf.gz': { id: 'model', name: 'tr-az.tzf.gz', size: 1, hash: 'h' } },
    }));
    await removeLostContent();
    expect([...saved.content]).toEqual(['model']);
  });

  it('leaves a file being saved at the same time', async () => {
    saved.content.add('lost');
    await Promise.all([
      saveFileBytes('c', 'm1', new Blob(['12'])),
      removeLostContent(),
      saveFileBytes('c', 'm2', new Blob(['123'])),
    ]);
    expect(saved.content.size).toBe(2);
    expect(saved.content).toEqual(new Set(saved.rows.keys()));
  });

  it('leaves a file still arriving, which is attached after it', async () => {
    const writer = createContentWriter(3, ContentSink.Store, '');

    writer.add(new Uint8Array([1, 2, 3]));

    const { row } = await writer.finish();

    await removeLostContent();
    expect(saved.content.size).toBe(1);
    expect(await attachWritten('c', 'p.m', row as BlobRow)).toBe(true);
    await removeLostContent();
    expect(saved.content.size).toBe(1);
    // Named now, so once its row is gone it is a leftover like any other.
    saved.rows.clear();
    await removeLostContent();
    expect(saved.content.size).toBe(0);
  });

  it('touches nothing when the chats could not be read, or nothing is saved', async () => {
    saved.content.add('lost');
    historyState.loaded = false;
    await removeLostContent();
    historyState.loaded = true;
    vi.mocked(isSaving).mockReturnValue(false);
    await removeLostContent();
    expect(saved.content.size).toBe(1);
  });
});

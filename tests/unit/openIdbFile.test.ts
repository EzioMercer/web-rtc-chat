import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDB_BLOCK } from '../../src/core/storage/config.ts';
import { openIdbFile } from '../../src/core/storage/openIdbFile.ts';

type File = Awaited<ReturnType<typeof openIdbFile>>;

const filled = (byte: number, length = IDB_BLOCK) => new Uint8Array(length).fill(byte);

const read = (file: File, at: number, length: number) => {
  const into = filled(255, length);
  const had = file.read(into, at);

  return { had, bytes: [...into] };
};

// The first byte of each of the file's blocks.
const blocks = (file: File) => Array.from({ length: file.size() / IDB_BLOCK }, (_, n) => (
  read(file, n * IDB_BLOCK, 1).bytes[0]));

const again = async (file: File) => {
  file.close();

  return openIdbFile();
};

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a file kept in IndexedDB', () => {
  it('is empty at first, and comes back as it was last saved', async () => {
    let file = await openIdbFile();

    expect(file.size()).toBe(0);
    [1, 2, 3].forEach((byte, n) => file.write(filled(byte), n * IDB_BLOCK));
    await file.save();
    file.write(filled(9), IDB_BLOCK);

    file = await again(file);
    expect(blocks(file)).toEqual([1, 2, 3]);
  });

  it('reads and writes anywhere, across blocks and past its end', async () => {
    const file = await openIdbFile();

    file.write(filled(1), 0);
    file.write(filled(2), IDB_BLOCK);
    file.write(new Uint8Array([7, 8, 9]), IDB_BLOCK - 1);

    expect(read(file, IDB_BLOCK - 2, 5)).toEqual({ had: 5, bytes: [1, 7, 8, 9, 2] });
    expect(read(file, IDB_BLOCK * 2 - 1, 3)).toEqual({ had: 1, bytes: [2, 0, 0] });
    expect(read(file, IDB_BLOCK * 5, 2)).toEqual({ had: 0, bytes: [0, 0] });
  });

  it('a block that was never written reads as zeros, also after it is saved', async () => {
    let file = await openIdbFile();

    file.write(filled(3), IDB_BLOCK * 2);
    await file.save();
    file = await again(file);
    expect(blocks(file)).toEqual([0, 0, 3]);
  });

  it('cut short, what is after its end is gone, and stays gone when it grows again', async () => {
    let file = await openIdbFile();

    [1, 2, 3].forEach((byte, n) => file.write(filled(byte), n * IDB_BLOCK));
    await file.save();
    file.truncate(IDB_BLOCK);
    await file.save();
    file = await again(file);
    expect(blocks(file)).toEqual([1]);

    file.write(filled(4), IDB_BLOCK * 2);
    await file.save();
    file = await again(file);
    expect(blocks(file)).toEqual([1, 0, 4]);
  });

  it('what can\'t be saved is undone, and the next save goes on from there', async () => {
    let file = await openIdbFile();

    [1, 2].forEach((byte, n) => file.write(filled(byte), n * IDB_BLOCK));
    await file.save();

    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });

    file.write(filled(8), 0);
    file.write(filled(9), IDB_BLOCK * 2);
    file.truncate(IDB_BLOCK);
    await expect(file.save()).rejects.toThrow('Full');
    expect(blocks(file)).toEqual([1, 2]);
    put.mockRestore();

    file.write(filled(5), IDB_BLOCK);
    await file.save();
    file = await again(file);
    expect(blocks(file)).toEqual([1, 5]);
  });
});

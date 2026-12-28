import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import { FILE_OPEN_MS, HELD_RETRY_MS, MAX_OPEN_FILES } from '../../src/core/storage/config.ts';
import { createFileOps } from '../../src/core/storage/fileOps.ts';
import { StoreKind } from '../../src/core/storage/StoreKind.ts';

// The browser's private file storage, with its rule that matters here: while a file is open, nothing else can open
// or delete it.
const fakeStorage = () => {
  const files = new Map<string, Uint8Array>();
  const open = new Set<string>();
  const stats = { opened: 0, full: false };

  const locked = () => Object.assign(new Error('Locked'), { name: 'NoModificationAllowedError' });

  const missing = () => Object.assign(new Error('Missing'), { name: 'NotFoundError' });

  const handleOf = (name: string) => {
    let closed = false;

    const mustBeOpen = () => {
      if (closed) {
        throw new Error('Closed');
      }
    };

    return {
      read: (into: Uint8Array, { at }: { at: number }) => {
        mustBeOpen();

        const part = files.get(name)?.subarray(at, at + into.length) ?? new Uint8Array();

        into.set(part);

        return part.length;
      },
      write: (bytes: Uint8Array, { at }: { at: number }) => {
        mustBeOpen();

        if (stats.full) {
          throw Object.assign(new Error('Full'), { name: 'QuotaExceededError' });
        }

        const before = files.get(name) ?? new Uint8Array();
        const after = new Uint8Array(Math.max(before.length, at + bytes.length));

        after.set(before);
        after.set(bytes, at);
        files.set(name, after);

        return bytes.length;
      },
      getSize: () => files.get(name)?.length ?? 0,
      flush: mustBeOpen,
      truncate: () => undefined,
      close: () => {
        closed = true;
        open.delete(name);
      },
    };
  };

  const folder = {
    getFileHandle: (name: string, { create }: { create: boolean }) => {
      if (!files.has(name)) {
        if (!create) {
          return Promise.reject(missing());
        }

        files.set(name, new Uint8Array());
      }

      return Promise.resolve({
        createSyncAccessHandle: () => {
          if (open.has(name)) {
            return Promise.reject(locked());
          }

          open.add(name);
          stats.opened += 1;

          return Promise.resolve(handleOf(name));
        },
      });
    },
    removeEntry: (name: string) => {
      if (open.has(name)) {
        return Promise.reject(locked());
      }

      return files.delete(name) ? Promise.resolve() : Promise.reject(missing());
    },
    keys: () => files.keys(),
  };

  const root = { getDirectoryHandle: () => Promise.resolve(folder) };

  return { files, open, stats, getDirectory: () => Promise.resolve(root) };
};

let storage: ReturnType<typeof fakeStorage>;
let ops: ReturnType<typeof createFileOps>;

const file = (pieces: number) => new Blob([new Uint8Array((pieces - 1) * FILE_CHUNK + 3).fill(7)]);

const shapeOf = (blob: string, pieces: number) => ({ blob, size: (pieces - 1) * FILE_CHUNK + 3, count: pieces });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  storage = fakeStorage();
  vi.stubGlobal('navigator', { storage });
  ops = createFileOps();
  ops.open(
    await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    StoreKind.Sqlite,
    false,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('files kept open', () => {
  it('a file is opened once for all its pieces, and closed a moment after the last one', async () => {
    await ops.write('a', file(6));
    expect(storage.stats.opened).toBe(1);

    const pieces = await Promise.all([0, 1, 2, 3, 4, 5].map(n => ops.read(shapeOf('a', 6), n)));

    expect(pieces.map(piece => piece.length)).toEqual([...Array<number>(5).fill(FILE_CHUNK), 3]);
    expect(pieces.every(piece => piece.every(byte => byte === 7))).toBe(true);
    expect(storage.stats.opened).toBe(1);

    await vi.advanceTimersByTimeAsync(FILE_OPEN_MS - 1);
    expect(storage.open.size).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(storage.open.size).toBe(0);
    expect((await ops.read(shapeOf('a', 6), 5)).length).toBe(3);
  });

  it('one still open can be deleted', async () => {
    await ops.write('a', file(1));
    expect(storage.open.size).toBe(1);
    await ops.remove(StoreKind.Sqlite, ['a', 'never there']);
    expect(storage.files.size).toBe(0);
    await expect(ops.read(shapeOf('a', 1), 0)).rejects.toThrow('missing');
  });

  it('only a few are open at once', async () => {
    for (let i = 0; i < MAX_OPEN_FILES + 3; i += 1) {
      await ops.write(`f${i}`, file(1));
    }

    expect(storage.open.size).toBe(MAX_OPEN_FILES);
    expect(storage.open.has('f0')).toBe(false);
    expect((await ops.read(shapeOf('f0', 1), 0)).length).toBe(3);
  });

  it('one a closed tab still holds is opened, or deleted, as soon as it lets go', async () => {
    await ops.write('a', file(1));
    await vi.advanceTimersByTimeAsync(FILE_OPEN_MS);
    storage.open.add('a');

    const read = ops.read(shapeOf('a', 1), 0);

    await vi.advanceTimersByTimeAsync(HELD_RETRY_MS);
    storage.open.delete('a');
    await vi.advanceTimersByTimeAsync(HELD_RETRY_MS);
    expect((await read).length).toBe(3);

    await vi.advanceTimersByTimeAsync(FILE_OPEN_MS);
    storage.open.add('a');

    const removed = ops.remove(StoreKind.Sqlite, ['a']);

    await vi.advanceTimersByTimeAsync(HELD_RETRY_MS);
    storage.open.delete('a');
    await vi.advanceTimersByTimeAsync(HELD_RETRY_MS);
    await removed;
    expect(storage.files.size).toBe(0);
  });

  it('a write that fails (no room) lets go of the file', async () => {
    storage.stats.full = true;
    await expect(ops.write('a', file(1))).rejects.toThrow('Full');
    expect(storage.open.size).toBe(0);
  });

  it('closing lets go of all of them', async () => {
    await ops.write('a', file(1));
    await ops.write('b', file(1));
    ops.close();
    expect(storage.open.size).toBe(0);
  });
});

describe('files saved piece by piece', () => {
  const piece = (byte: number, length = FILE_CHUNK) => new Uint8Array(length).fill(byte);

  it('in any order, before anyone knows how many there are', async () => {
    await ops.writePiece('a', 1, false, piece(1));
    await ops.writePiece('a', 2, true, piece(2, 3));
    await ops.writePiece('a', 0, false, piece(0));

    const pieces = await Promise.all([0, 1, 2].map(n => ops.read(shapeOf('a', 3), n)));

    expect(pieces.map(({ length }) => length)).toEqual([FILE_CHUNK, FILE_CHUNK, 3]);
    expect(pieces.every((bytes, n) => bytes.every(byte => byte === n))).toBe(true);
    expect(await ops.have(shapeOf('a', 3), StoreKind.Sqlite)).toBe(3);
  });

  it('a piece in another\'s place, or a file cut short or with more after its end, doesn\'t open', async () => {
    await ops.writePiece('a', 0, false, piece(0));
    await ops.writePiece('a', 1, false, piece(1));
    await ops.writePiece('a', 2, true, piece(2));

    // As if it had one piece fewer, or one more.
    const cut = { blob: 'a', size: FILE_CHUNK * 2, count: 2 };
    const longer = { blob: 'a', size: FILE_CHUNK * 4, count: 4 };

    expect((await ops.read(cut, 0)).length).toBe(FILE_CHUNK);
    await expect(ops.read(cut, 1)).rejects.toThrow();
    await expect(ops.read(longer, 2)).rejects.toThrow();

    const bytes = storage.files.get('a') as Uint8Array;
    const stride = bytes.length / 3;
    const first = bytes.slice(0, stride);

    bytes.copyWithin(0, stride, stride * 2);
    bytes.set(first, stride);

    const shape = { blob: 'a', size: FILE_CHUNK * 3, count: 3 };

    await expect(ops.read(shape, 0)).rejects.toThrow();
    await expect(ops.read(shape, 1)).rejects.toThrow();
  });
});

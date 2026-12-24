import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileStore } from '../../src/core/storage/fileStore.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the files\' storage, closed (everything was just deleted)', () => {
  it('is not opened again by what still asks for a file', async () => {
    const open = vi.fn();

    vi.stubGlobal('indexedDB', { open });
    fileStore.close();

    await expect(fileStore.read({ blob: 'b', size: 1, count: 1 }, 0)).rejects.toThrow('closed');
    await expect(fileStore.writePiece({ blob: 'b', size: 1, count: 1 }, 0, new Uint8Array()))
      .rejects.toThrow('closed');
    await expect(fileStore.owners()).rejects.toThrow('closed');
    expect(open).not.toHaveBeenCalled();
  });

  it('still works out a fingerprint, which needs no storage (a temporary identity)', async () => {
    fileStore.close();

    await expect(fileStore.fingerprint(new Blob(['a']))).resolves.toMatch(/^[0-9a-f]{64}$/);
  });
});

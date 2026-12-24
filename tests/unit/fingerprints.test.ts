import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fingerprints } from '../../src/core/history/fingerprints.ts';
import { fileStore } from '../../src/core/storage/fileStore.ts';

vi.mock('../../src/core/storage/fileStore.ts', () => ({ fileStore: { fingerprint: vi.fn() } }));

beforeEach(() => {
  vi.mocked(fileStore.fingerprint).mockReset().mockResolvedValue('hash');
});

describe('fingerprints', () => {
  it('a file saved and sent at the same time is worked out once', async () => {
    const file = new Blob(['a']);

    expect(await Promise.all([fingerprints.of(file), fingerprints.of(file)])).toEqual(['hash', 'hash']);
    expect(await fingerprints.of(file)).toBe('hash');
    expect(fileStore.fingerprint).toHaveBeenCalledOnce();
  });

  it('one that failed is tried again', async () => {
    const file = new Blob(['a']);

    vi.mocked(fileStore.fingerprint).mockRejectedValueOnce(new Error('No worker'));
    await expect(fingerprints.of(file)).rejects.toThrow('No worker');
    expect(await fingerprints.of(file)).toBe('hash');
  });

  it('another file object is another work', async () => {
    await fingerprints.of(new Blob(['a']));
    await fingerprints.of(new Blob(['a']));
    expect(fileStore.fingerprint).toHaveBeenCalledTimes(2);
  });
});

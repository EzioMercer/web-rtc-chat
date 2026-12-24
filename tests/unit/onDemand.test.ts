import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissingFile } from '../../src/core/failure/MissingFile.ts';
import { LOAD_RETRY_MS, LOAD_TRIES } from '../../src/core/loading/config.ts';
import { onDemand } from '../../src/core/loading/onDemand.ts';

let onLine = true;

beforeEach(() => {
  vi.useFakeTimers();
  onLine = true;
  vi.stubGlobal('document', { querySelectorAll: () => [] });
  vi.stubGlobal('navigator', {
    get onLine() {
      return onLine;
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const lost = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

describe('onDemand', () => {
  it('loads a file once, however often it is asked for, and has it at once from then on', async () => {
    const contents = {};
    const download = vi.fn(() => Promise.resolve(contents));
    const file = onDemand(download);

    expect(file.loaded()).toBeNull();
    expect(await Promise.all([file.load(), file.load()])).toEqual([contents, contents]);
    expect(await file.load()).toBe(contents);
    expect(file.loaded()).toBe(contents);
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('asks again after a moment without network', async () => {
    const contents = {};
    const download = vi.fn(lost as () => Promise<object>).mockImplementationOnce(lost).mockResolvedValueOnce(contents);
    const loading = onDemand(download).load();

    await vi.advanceTimersByTimeAsync(LOAD_RETRY_MS);
    expect(await loading).toBe(contents);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it('says that the file is missing after a few tries, and starts anew the next time', async () => {
    const contents = {};
    const download = vi.fn(lost as () => Promise<object>);
    const file = onDemand(download);
    const failed = expect(file.load()).rejects.toBeInstanceOf(MissingFile);

    await vi.advanceTimersByTimeAsync(LOAD_RETRY_MS * LOAD_TRIES);
    await failed;
    expect(download).toHaveBeenCalledTimes(LOAD_TRIES);
    expect(file.loaded()).toBeNull();

    download.mockResolvedValueOnce(contents);
    expect(await file.load()).toBe(contents);
  });

  it('doesn\'t wait when the device is offline', async () => {
    const download = vi.fn(lost);

    onLine = false;
    await expect(onDemand(download).load()).rejects.toBeInstanceOf(MissingFile);
    expect(download).toHaveBeenCalledTimes(1);
  });
});

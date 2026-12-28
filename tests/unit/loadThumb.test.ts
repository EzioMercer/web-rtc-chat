import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fileIndex } from '../../src/core/history/fileIndex.ts';
import { fileWrites } from '../../src/core/history/fileWrites.ts';
import { loadFileBlob } from '../../src/core/history/loadFileBlob.ts';
import { loadThumb } from '../../src/core/history/loadThumb.ts';
import { THUMB_MAX_BYTES } from '../../src/core/media/config.ts';
import { makeThumb } from '../../src/core/media/thumb/makeThumb.ts';
import { data } from '../../src/core/storage/data.ts';
import { type Change, ChangeType } from '../../src/core/storage/engineTypes.ts';

vi.mock('../../src/core/history/loadFileBlob.ts');
vi.mock('../../src/core/media/thumb/makeThumb.ts');

const CHAT = 'anna';
const SMALL = new Uint8Array([1, 2, 3]);

const thumbs = new Map<string, Uint8Array<ArrayBuffer>>();
const never = new AbortController().signal;

const photo = (id: string, size = 1000) => ({ id, size, mime: 'image/jpeg' });

const save = (id: string) => fileIndex.attach(CHAT, id, {
  id: `content of ${id}`,
  size: 1000,
  count: 1,
  hash: `hash of ${id}`,
});

// What was to be saved is.
const saved = () => fileWrites(() => Promise.resolve());

const bytesOf = async (blob: Blob | null) => (blob ? [...new Uint8Array(await blob.arrayBuffer())] : null);

describe('a small picture', () => {
  beforeEach(() => {
    thumbs.clear();
    vi.restoreAllMocks();
    vi.mocked(loadFileBlob).mockReset().mockResolvedValue(new Blob(['a photo']));
    vi.mocked(makeThumb).mockReset().mockResolvedValue(new Blob([SMALL]));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(data, 'thumb').mockImplementation(blob => Promise.resolve(thumbs.get(blob) ?? null));
    vi.spyOn(data, 'write').mockImplementation((changes: Change[]) => {
      changes.forEach((change) => {
        if (change.type === ChangeType.PutThumb) {
          thumbs.set(change.blob, change.bytes);
        }
      });

      return Promise.resolve();
    });
  });

  it('is made once, then read as it was saved', async () => {
    save('once');

    expect(await bytesOf(await loadThumb(CHAT, photo('once'), never))).toEqual([...SMALL]);
    await saved();
    expect(await bytesOf(await loadThumb(CHAT, photo('once'), never))).toEqual([...SMALL]);
    expect(loadFileBlob).toHaveBeenCalledTimes(1);
  });

  it('is made again when its file isn\'t saved (a temporary identity)', async () => {
    expect(await bytesOf(await loadThumb(CHAT, photo('unsaved'), never))).toEqual([...SMALL]);
    await saved();
    expect(thumbs.size).toBe(0);
  });

  it('isn\'t made of a file too big to read whole', async () => {
    save('big');

    expect(await loadThumb(CHAT, photo('big', THUMB_MAX_BYTES + 1), never)).toBeNull();
    expect(loadFileBlob).not.toHaveBeenCalled();
  });

  it('that the browser can\'t make isn\'t tried again, and the next one is made', async () => {
    save('broken');
    save('fine');
    vi.mocked(makeThumb).mockRejectedValueOnce(new Error('not a photo'));

    const both = [loadThumb(CHAT, photo('broken'), never), loadThumb(CHAT, photo('fine'), never)];

    expect(await bytesOf(await both[0])).toBeNull();
    expect(await bytesOf(await both[1])).toEqual([...SMALL]);
    expect(await loadThumb(CHAT, photo('broken'), never)).toBeNull();
    expect(loadFileBlob).toHaveBeenCalledTimes(2);
  });

  it('of a missing file is refused, and the next one is made', async () => {
    save('gone');
    save('there');
    vi.mocked(loadFileBlob).mockRejectedValueOnce(new Error('missing'));

    const both = [loadThumb(CHAT, photo('gone'), never), loadThumb(CHAT, photo('there'), never)];

    await expect(both[0]).rejects.toThrow('missing');
    expect(await bytesOf(await both[1])).toEqual([...SMALL]);
  });

  it('is made one at a time, and not at all once scrolled past', async () => {
    let finish: (blob: Blob) => void = () => undefined;

    vi.mocked(makeThumb).mockImplementationOnce(() => new Promise((resolve) => {
      finish = resolve;
    }));
    save('first');
    save('passed');
    save('last');

    const passed = new AbortController();
    const all = [
      loadThumb(CHAT, photo('first'), never),
      loadThumb(CHAT, photo('passed'), passed.signal),
      loadThumb(CHAT, photo('last'), never),
    ];

    await vi.waitFor(() => expect(makeThumb).toHaveBeenCalledTimes(1));
    passed.abort();
    expect(loadFileBlob).toHaveBeenCalledTimes(1);
    finish(new Blob([SMALL]));
    expect((await Promise.all(all)).map(thumb => thumb !== null)).toEqual([true, false, true]);
    expect(loadFileBlob).toHaveBeenCalledTimes(2);
  });

  it('isn\'t saved when its file was deleted meanwhile', async () => {
    save('deleted');
    vi.mocked(makeThumb).mockImplementationOnce(() => {
      fileIndex.detach(CHAT, 'deleted');

      return Promise.resolve(new Blob([SMALL]));
    });
    await loadThumb(CHAT, photo('deleted'), never);
    await saved();
    expect(thumbs.size).toBe(0);
  });

  it('made while its file is still being saved is saved after it', async () => {
    let written: () => void = () => undefined;

    void fileWrites(async () => {
      await new Promise<void>((resolve) => {
        written = resolve;
      });
      save('coming');
    });

    expect(await bytesOf(await loadThumb(CHAT, photo('coming'), never))).toEqual([...SMALL]);
    expect(thumbs.size).toBe(0);
    written();
    await saved();
    expect([...thumbs.keys()]).toEqual(['content of coming']);
  });
});

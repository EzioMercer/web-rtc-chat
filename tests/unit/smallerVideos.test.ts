import { afterEach, describe, expect, it, vi } from 'vitest';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import {
  SMALLER_VIDEO_LEAST_BYTES,
  SMALLER_VIDEO_LEAST_RATE,
  SMALLER_VIDEO_RATE,
} from '../../src/core/media/config.ts';
import { canBeSmaller } from '../../src/core/media/smaller/canBeSmaller.ts';
import { cutPieces } from '../../src/core/media/smaller/cutPieces.ts';
import { Outlook } from '../../src/core/media/smaller/Outlook.ts';
import { planVideo } from '../../src/core/media/smaller/planVideo.ts';
import { previewSmaller } from '../../src/core/media/smaller/previewSmaller.ts';

const MB = 1024 * 1024;

const film = (width: number, height: number, seconds = 10, fps = 30) => ({ frame: { width, height }, seconds, fps });

const fileOf = (type: string, size = SMALLER_VIDEO_LEAST_BYTES) => new File([new Uint8Array(size)], 'a', { type });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('which videos have a smaller copy', () => {
  it('those that can be read, that aren\'t small already', () => {
    expect(['mp4', 'quicktime', 'webm', '3gpp', 'x-matroska'].every(kind => canBeSmaller(fileOf(`video/${kind}`))))
      .toBe(true);
    expect(['video/x-msvideo', 'video/mpeg', 'audio/mp4'].some(type => canBeSmaller(fileOf(type)))).toBe(false);
    expect(canBeSmaller(fileOf('video/mp4', SMALLER_VIDEO_LEAST_BYTES - 1))).toBe(false);
  });

  it('none where the browser has no encoder: nothing is loaded to look at it', async () => {
    const started = vi.fn();

    vi.spyOn(console, 'warn').mockReturnValue();
    vi.stubGlobal('VideoEncoder', undefined);
    vi.stubGlobal('Worker', started);

    const file = fileOf('video/mp4');

    expect(await previewSmaller(file)).toEqual({ outlook: Outlook.NotHere, bytes: file.size });
    expect(started).not.toHaveBeenCalled();
  });
});

describe('how a video is made smaller', () => {
  it('its shorter side is 720 at most, whichever way it is turned, and both are even', () => {
    expect(planVideo(film(1920, 1080), 100 * MB)?.frame).toEqual({ width: 1280, height: 720 });
    expect(planVideo(film(2160, 3840), 100 * MB)?.frame).toEqual({ width: 720, height: 1280 });
    expect(planVideo(film(2336, 1080), 100 * MB)?.frame).toEqual({ width: 1558, height: 720 });
    expect(planVideo(film(853, 480), 100 * MB)?.frame).toEqual({ width: 854, height: 480 });
  });

  it('a smaller picture gets fewer bits, but not too few', () => {
    expect(planVideo(film(1920, 1080), 100 * MB)?.rate).toBe(SMALLER_VIDEO_RATE);
    expect(planVideo(film(960, 540), 100 * MB)?.rate).toBe(SMALLER_VIDEO_RATE * 0.5625);
    expect(planVideo(film(320, 240), 100 * MB)?.rate).toBe(SMALLER_VIDEO_LEAST_RATE);
  });

  it('keeps every second, fourth… picture of one with very many', () => {
    const fpsOf = (fps: number) => planVideo(film(1920, 1080, 10, fps), 100 * MB)?.fps;

    expect([24, 25, 30, 30.2, 40].map(fpsOf)).toEqual(Array(5).fill(undefined));
    expect([50, 60, 120, 240].map(fpsOf)).toEqual([25, 30, 30, 30]);
  });

  it('is told about how big it will be, and goes as it is when that saves too little', () => {
    const plan = planVideo(film(1920, 1080, 60), 100 * MB);

    expect(plan?.bytes).toBeGreaterThan(15_000_000);
    expect(plan?.bytes).toBeLessThan(17_000_000);
    expect(planVideo(film(1920, 1080, 60), 20_000_000)).not.toBeNull();
    expect(planVideo(film(1920, 1080, 60), 19_000_000)).toBeNull();
  });
});

describe('cutting a file being written into pieces', () => {
  const cut = async (writes: [Uint8Array, number][]) => {
    const given: { n: number; piece: Uint8Array; last: boolean }[] = [];
    const { write, end } = cutPieces(async (n, piece, last) => void given.push({ n, piece, last }));

    for (const [bytes, position] of writes) {
      await write(bytes, position);
    }

    await end();

    return given;
  };

  const whole = (given: { n: number; piece: Uint8Array }[]) => (
    Buffer.concat([...given].sort((a, b) => a.n - b.n).map(({ piece }) => piece))
  );

  const bytes = (length: number, seed: number) => Uint8Array.from({ length }, (_, i) => (i * seed) ^ (i >> 8));

  it('gives each as soon as it is full, and the first at the end, with what was written into it late', async () => {
    const all = bytes(FILE_CHUNK * 2 + 700, 7);
    const late = new Uint8Array([1, 2, 3, 4]);
    const writes: [Uint8Array, number][] = [];

    for (let at = 0; at < all.length; at += 300_001) {
      writes.push([all.slice(at, at + 300_001), at]);
    }

    const given = await cut([...writes, [late, 40]]);

    all.set(late, 40);
    expect(given.map(({ n, last }) => [n, last])).toEqual([[1, false], [2, true], [0, false]]);
    expect(whole(given).equals(Buffer.from(all))).toBe(true);
  });

  it('one that ends where a piece does, one of a single piece, and one written in one go', async () => {
    const sizes = [
      [FILE_CHUNK * 2, [1, 0]],
      [FILE_CHUNK, [0]],
      [5, [0]],
      [FILE_CHUNK * 3 + 1, [1, 2, 3, 0]],
    ] as const;

    for (const [length, order] of sizes) {
      const all = bytes(length, 3);
      const given = await cut([[all, 0]]);

      expect(given.map(({ n }) => n)).toEqual(order);
      expect(given.filter(({ last }) => last).map(({ n }) => n)).toEqual([Math.ceil(length / FILE_CHUNK) - 1]);
      expect(whole(given).equals(Buffer.from(all))).toBe(true);
    }
  });

  it('waits until a piece is dealt with, so they never pile up', async () => {
    let dealt = () => undefined as void;

    let given = 0;
    const { write } = cutPieces(() => {
      given += 1;

      return new Promise((resolve) => {
        dealt = resolve;
      });
    });
    let written = false;

    const writing = write(new Uint8Array(FILE_CHUNK * 4), 0).then(() => {
      written = true;
    });

    for (let n = 1; n <= 2; n += 1) {
      await vi.waitFor(() => expect(given).toBe(n));
      await new Promise(resolve => setTimeout(resolve, 5));
      expect([given, written]).toEqual([n, false]);
      dealt();
    }

    await writing;
  });

  it('refuses what would change a piece given already', async () => {
    await expect(cut([[new Uint8Array(FILE_CHUNK * 3), 0], [new Uint8Array(1), FILE_CHUNK + 5]])).rejects.toThrow();
  });
});

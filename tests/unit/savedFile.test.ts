import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import { playableType } from '../../src/core/media/playableType.ts';
import { giveAddress } from '../../src/core/worker/giveAddress.ts';
import { viewableType } from '../../src/features/chat/viewableType.ts';
import { startWorker } from './helpers/startWorker.ts';

const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 '
  + 'Safari/605.1.15';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  + 'CriOS/140.0.0.0 Mobile/15E148 Safari/604.1';

const SIZE = FILE_CHUNK * 9 + 500;
const film = new Uint8Array(SIZE).map((_, i) => (i * 7 + (i >> 12)) % 251);

// The pieces read so far, and one that can't be.
let read: number[] = [];
let broken = -1;

const pieces = {
  size: SIZE,
  read: async (n: number) => {
    read.push(n);

    if (n === broken) {
      throw new Error('gone');
    }

    return film.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK);
  },
};

// The page's side hears the worker through `listeners`.
let listeners: Set<(event: MessageEvent) => void>;

const openPage = (userAgent = CHROME, controller: object | null = {}) => {
  listeners = new Set();
  vi.stubGlobal('navigator', {
    userAgent,
    serviceWorker: {
      controller,
      addEventListener: (_type: string, hear: (event: MessageEvent) => void) => listeners.add(hear),
    },
  });
};

const worker = startWorker(event => listeners.forEach(hear => hear(event)));

const give = () => giveAddress(pieces, 'video/mp4')!;

const bytesOf = async (response: Response | null) => new Uint8Array(await response!.arrayBuffer());

const same = (bytes: Uint8Array, first: number, last: number) => (
  bytes.length === last - first + 1 && bytes.every((byte, i) => byte === film[first + i])
);

describe('a big saved video at an address of its own', () => {
  beforeEach(() => {
    read = [];
    broken = -1;
    openPage();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is there whole for one who asks for no part', async () => {
    const answer = await worker.ask(give().url);

    expect(answer?.status).toBe(200);
    expect(answer?.headers.get('Content-Type')).toBe('video/mp4');
    expect(answer?.headers.get('Content-Length')).toBe(String(SIZE));
    expect(answer?.headers.get('Accept-Ranges')).toBe('bytes');
    expect(answer?.headers.get('Cache-Control')).toBe('no-store');
    expect(answer?.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(same(await bytesOf(answer), 0, SIZE - 1)).toBe(true);
    expect(read).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it.each([
    ['bytes=0-1', 0, 1, [0]],
    ['bytes=0-', 0, SIZE - 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
    ['within a piece', FILE_CHUNK + 10, FILE_CHUNK + 20, [1]],
    ['up to the end of a piece', FILE_CHUNK, FILE_CHUNK * 2 - 1, [1]],
    ['over two pieces', FILE_CHUNK * 3 - 1, FILE_CHUNK * 3, [2, 3]],
    ['bytes=-700', SIZE - 700, SIZE - 1, [8, 9]],
    [`bytes=${SIZE - 5}-${SIZE + 5000}`, SIZE - 5, SIZE - 1, [9]],
    [`bytes=-${SIZE * 2}`, 0, SIZE - 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
  ])('gives the part asked for, reading only its pieces: %s', async (range, first, last, used) => {
    const answer = await worker.ask(give().url, {
      Range: range.startsWith('bytes') ? range : `bytes=${first}-${last}`,
    });

    expect(answer?.status).toBe(206);
    expect(answer?.headers.get('Content-Range')).toBe(`bytes ${first}-${last}/${SIZE}`);
    expect(answer?.headers.get('Content-Length')).toBe(String(last - first + 1));
    expect(same(await bytesOf(answer), first, last)).toBe(true);
    expect(read).toEqual(used);
  });

  it.each([`bytes=${SIZE}-`, 'bytes=20-10', 'bytes=-0'])('has no such part: %s', async (range) => {
    const answer = await worker.ask(give().url, { Range: range });

    expect(answer?.status).toBe(416);
    expect(answer?.headers.get('Content-Range')).toBe(`bytes */${SIZE}`);
    expect(read).toEqual([]);
  });

  it('is read one piece ahead of what is used, and no more once the player leaves', async () => {
    const answer = await worker.ask(give().url, { Range: 'bytes=0-' });
    const reader = answer!.body!.getReader();

    for (let used = 1; used <= 3; used += 1) {
      await reader.read();
      await vi.waitFor(() => expect(read.length).toBe(used + 1));
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(read.length).toBe(used + 1);
    }

    await reader.cancel();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(read).toEqual([0, 1, 2, 3]);
  });

  it('gives a tab that goes there an empty page, for our player to be drawn in', async () => {
    const answer = await worker.ask(give().url, {}, 'navigate');

    expect(answer?.status).toBe(200);
    expect(answer?.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(await answer!.text()).toBe('<!doctype html><meta charset="utf-8">');
    expect(read).toEqual([]);
  });

  // Browsers stop an idle one after half a minute or so, and start it again when it is needed.
  it('is there for a worker started later too', async () => {
    const later = startWorker(event => listeners.forEach(hear => hear(event)));
    const { url } = give();

    await bytesOf(await worker.ask(url, { Range: 'bytes=0-9' }));

    expect(same(await bytesOf(await later.ask(url, { Range: 'bytes=5-20' })), 5, 20)).toBe(true);
  });

  it('breaks off when a piece can\'t be read, or its address is taken back meanwhile', async () => {
    broken = 1;
    await expect(bytesOf(await worker.ask(give().url))).rejects.toThrow('could not be read');

    broken = -1;

    const address = give();
    const answer = await worker.ask(address.url);

    address.free();
    await expect(bytesOf(answer)).rejects.toThrow('could not be read');
  });

  it('isn\'t there any more once its address is taken back, nor at a made-up one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });

    const address = give();

    address.free();

    for (const url of [address.url, '/web-rtc-chat/saved-file/made-up']) {
      const answer = worker.ask(url);

      await vi.advanceTimersByTimeAsync(10_000);
      expect((await answer)?.status).toBe(404);
    }

    expect(read).toEqual([]);
  });

  // Firefox would keep what it plays on the disk, unencrypted, and Safari may.
  it.each([['Firefox', FIREFOX], ['Safari', SAFARI], ['Chrome on an iPhone', IPHONE_CHROME]])(
    'has no address in %s',
    (_name, userAgent) => {
      openPage(userAgent);
      expect(giveAddress(pieces, 'video/mp4')).toBeNull();
    },
  );

  it('has none while no worker has the page', () => {
    openPage(CHROME, null);
    expect(giveAddress(pieces, 'video/mp4')).toBeNull();
  });
});

describe('the type of an address', () => {
  it.each([
    ['video/mp4', 'video/mp4'],
    ['Audio/WebM; codecs=opus', 'audio/webm'],
    ['video/x-matroska', 'video/x-matroska'],
    ['text/html', null],
    ['video/mp4, text/html', null],
    ['video/mp4\r\nX: y', null],
    ['image/png', null],
    ['', null],
  ])('of %j is %j', (mime, type) => {
    expect(playableType(mime)).toBe(type);
  });

  it('opens in a tab for what plays, pictures and PDFs only', () => {
    expect(['video/mp4', 'image/png', 'application/pdf', 'image/svg+xml', 'text/html'].map(viewableType))
      .toEqual(['video/mp4', 'image/png', 'application/pdf', null, null]);
  });
});

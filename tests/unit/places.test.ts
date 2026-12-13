import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFormat } from '../../src/core/format/makeFormat.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';
import { parsePlaces } from '../../src/core/places/parsePlaces.ts';
import { roughArea } from '../../src/core/places/roughArea.ts';

const BAKU = { lat: 40.4093, lng: 49.8671 };

const place = (fields: Record<string, unknown>) => ({
  lat: '40.37',
  lon: '49.84',
  name: 'Nizami Street',
  display_name: 'Nizami Street, Sabail, Baku, Azerbaijan',
  boundingbox: ['40.36', '40.38', '49.83', '49.85'],
  ...fields,
});

describe('parsePlaces', () => {
  it('reads a place: its point, name, the rest of its address and its box', () => {
    expect(parsePlaces([place({})])).toEqual([{
      lat: 40.37,
      lng: 49.84,
      name: 'Nizami Street',
      detail: 'Sabail, Baku, Azerbaijan',
      bounds: [49.83, 40.36, 49.85, 40.38],
    }]);
  });

  it('names a place without a name by its address, a house number with its street', () => {
    const [house, other] = parsePlaces([
      place({ name: '', display_name: '12, Nizami Street, Baku, Azerbaijan' }),
      place({ name: undefined, display_name: 'Fountain Square, Baku' }),
    ]);

    expect(house).toMatchObject({ name: '12, Nizami Street', detail: 'Baku, Azerbaijan' });
    expect(other).toMatchObject({ name: 'Fountain Square', detail: 'Baku' });
  });

  it('keeps the whole address as the detail when the name is not its first part', () => {
    expect(parsePlaces([place({ name: 'Old City', display_name: 'İçərişəhər, Baku' })])[0])
      .toMatchObject({ name: 'Old City', detail: 'İçərişəhər, Baku' });
  });

  it('leaves out anything that is not a place, and never throws', () => {
    for (const answer of [null, undefined, 42, 'text', {}, { length: 1, 0: place({}) }]) {
      expect(parsePlaces(answer)).toEqual([]);
    }

    expect(parsePlaces([
      null,
      'place',
      7,
      [],
      place({ lat: '91' }),
      place({ lon: '-180.5' }),
      place({ lat: 40.37 }),
      place({ lat: '' }),
      place({ lon: 'Infinity' }),
      place({ lat: 'NaN' }),
      place({ name: '', display_name: '' }),
      place({ name: 5, display_name: ['Baku'] }),
    ])).toEqual([]);
  });

  it('cuts long names and drops a wrong box', () => {
    const [long, flipped, short, junk] = parsePlaces([
      place({ name: 'x'.repeat(5000), display_name: 'y'.repeat(5000) }),
      place({ boundingbox: ['40.38', '40.36', '49.83', '49.85'] }),
      place({ boundingbox: ['40.36', '40.38', '49.83'] }),
      place({ boundingbox: ['a', 'b', 'c', 'd'] }),
    ]);

    expect(long.name.length).toBeLessThanOrEqual(200);
    expect(long.detail.length).toBeLessThanOrEqual(200);
    expect([flipped.bounds, short.bounds, junk.bounds]).toEqual([undefined, undefined, undefined]);
  });
});

describe('roughArea', () => {
  it('gives every spot in one grid cell the same box, which holds the spot but is not centred on it', () => {
    const box = roughArea(BAKU);

    expect(roughArea({ lat: 40.3, lng: 49.8 })).toEqual(box);
    expect(roughArea({ lat: 40.7, lng: 50.2 })).toEqual(box);

    const [west, south, east, north] = box;

    expect(west).toBeLessThan(BAKU.lng);
    expect(east).toBeGreaterThan(BAKU.lng);
    expect(south).toBeLessThan(BAKU.lat);
    expect(north).toBeGreaterThan(BAKU.lat);
    expect(north - south).toBeCloseTo(1);
    expect((west + east) / 2).toBe(50);
    expect((south + north) / 2).toBe(40.5);
  });

  it('is about as wide as it is tall, away from the equator too', () => {
    const [west, , east] = roughArea({ lat: 60, lng: 10 });

    expect(east - west).toBeGreaterThan(2);
  });

  it('stays on the map at the poles and the 180° line', () => {
    for (const near of [{ lat: 90, lng: 0 }, { lat: -89.9, lng: 179.9 }, { lat: 0, lng: -180 }]) {
      const [west, south, east, north] = roughArea(near);

      expect(Math.abs(south)).toBeLessThanOrEqual(90);
      expect(Math.abs(north)).toBeLessThanOrEqual(90);
      expect(Math.abs(west)).toBeLessThanOrEqual(180);
      expect(Math.abs(east)).toBeLessThanOrEqual(180);
      expect(west).toBeLessThan(east);
      expect(south).toBeLessThan(north);
    }
  });
});

describe('Format.distance', () => {
  it('writes metres to the nearest 10, then kilometres', () => {
    const format = makeFormat('en', { ...DEFAULT_SETTINGS.formats });

    expect(format.distance(4)).toBe('0 m');
    expect(format.distance(846)).toBe('850 m');
    expect(format.distance(3249)).toBe('3.2 km');
    expect(format.distance(9_012_345)).toBe('9,012 km');
  });
});

describe('searchPlaces', () => {
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  let fetchMock: ReturnType<typeof vi.fn>;
  let online: boolean;

  // A fresh copy each time: nothing waiting or kept from another test.
  const load = async () => {
    vi.resetModules();

    return (await import('../../src/core/places/searchPlaces.ts')).searchPlaces;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    online = true;
    fetchMock = vi.fn(async () => answer([place({})]));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', { get onLine() {
      return online;
    } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks with the words, the language and the rough area, without cookies, naming only the site', async () => {
    const searchPlaces = await load();
    const found = await searchPlaces('  Nizami street  ', 'az', BAKU);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const params = new URL(url).searchParams;

    expect(found).toHaveLength(1);
    expect(url.startsWith('https://nominatim.openstreetmap.org/search?')).toBe(true);
    expect(Object.fromEntries(params)).toEqual({
      'q': 'Nizami street',
      'format': 'jsonv2',
      'limit': '10',
      'accept-language': 'az',
      'viewbox': roughArea(BAKU).join(','),
      'bounded': '0',
    });
    expect(url).not.toContain('40.4093');
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'strict-origin' });
  });

  it('sends no area while the map\'s place is not known, and cuts long words', async () => {
    const searchPlaces = await load();

    await searchPlaces('a'.repeat(1000), 'en', null);

    const params = new URL(fetchMock.mock.calls[0][0] as string).searchParams;

    expect(params.get('q')).toHaveLength(200);
    expect(params.has('viewbox')).toBe(false);
  });

  it('waits a second between two searches, and asks the same search only once', async () => {
    const searchPlaces = await load();
    const first = searchPlaces('one', 'en', BAKU);
    const second = searchPlaces('two', 'en', BAKU);

    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await Promise.all([first, second]);

    await searchPlaces('one', 'en', { lat: 40.3, lng: 49.8 });
    await searchPlaces('one ', 'en', BAKU);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const other = searchPlaces('one', 'ru', BAKU);

    await vi.advanceTimersByTimeAsync(1000);
    await other;
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('asks nothing offline, and fails when the service does not answer well', async () => {
    const searchPlaces = await load();
    const { AppError } = await import('../../src/core/i18n/AppError.ts');

    const key = (promise: Promise<unknown>) => promise.then(
      () => null,
      (err: unknown) => (err instanceof AppError ? err.text.key : 'other'),
    );

    online = false;
    expect(await key(searchPlaces('one', 'en', null))).toBe('location.search.offline');
    expect(fetchMock).not.toHaveBeenCalled();

    online = true;
    fetchMock.mockResolvedValueOnce(answer({ error: 'slow down' }, 429));
    expect(await key(searchPlaces('two', 'en', null))).toBe('location.search.down');

    fetchMock.mockResolvedValueOnce(new Response('<html>'));

    const third = key(searchPlaces('three', 'en', null));

    await vi.advanceTimersByTimeAsync(1000);
    expect(await third).toBe('location.search.down');

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const fourth = key(searchPlaces('four', 'en', null));

    await vi.advanceTimersByTimeAsync(1000);
    expect(await fourth).toBe('location.search.down');

    // A failed search is asked again next time.
    const again = searchPlaces('two', 'en', null);

    await vi.advanceTimersByTimeAsync(1000);
    expect(await again).toHaveLength(1);
  });
});

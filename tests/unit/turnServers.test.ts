import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JUMP_MS } from '../../src/core/time/config.ts';
import { fetchIceServers } from '../../src/core/turn/fetchIceServers.ts';
import { TURN_RENEW_EARLY_S, TURN_RETRY_MS } from '../../src/core/webrtc/config.ts';
import { ensureTurnServers, turnServers } from '../../src/core/webrtc/turnServers.ts';

const HOUR = 60 * 60_000;
const TTL_S = 24 * 60 * 60;

vi.mock('../../src/core/turn/fetchIceServers.ts', () => ({ fetchIceServers: vi.fn() }));

// The device clock and the stopwatch, moved by hand. They go on from test to test: the module keeps what it fetched.
let device = 1_800_000_000_000;
let stopwatch = 0;
let fetched = 0;

vi.spyOn(Date, 'now').mockImplementation(() => device);
vi.spyOn(performance, 'now').mockImplementation(() => stopwatch);

const pass = (ms: number) => {
  device += ms;
  stopwatch += ms;
};

const names = () => turnServers().map(server => server.username);

beforeEach(async () => {
  vi.mocked(fetchIceServers).mockImplementation(() => {
    fetched += 1;

    return Promise.resolve({ iceServers: [{ urls: 'turn:example', username: `n${fetched}` }], ttl: TTL_S });
  });
  // Whatever the last test left has expired.
  pass(2 * TTL_S * 1000);
  fetched = 0;
  await ensureTurnServers();
});

describe('TURN credentials', () => {
  it('are kept until shortly before they expire', async () => {
    pass((TTL_S - TURN_RENEW_EARLY_S) * 1000 - 1);
    await ensureTurnServers();
    expect(names()).toEqual(['n1']);
    pass(1);
    expect(names()).toEqual([]);
    await ensureTurnServers();
    expect(names()).toEqual(['n2']);
  });

  it('are dropped when the device slept and the stopwatch stopped meanwhile', async () => {
    device += 25 * HOUR;
    stopwatch += 1000;
    expect(names()).toEqual([]);
    await ensureTurnServers();
    expect(names()).toEqual(['n2']);
  });

  it('are fetched anew when the device clock is set back, as nobody knows how long that took', async () => {
    device -= HOUR;
    await ensureTurnServers();
    expect(names()).toEqual(['n2']);
  });

  it('are kept while the clock only wavers', async () => {
    device += JUMP_MS;
    await ensureTurnServers();
    expect(names()).toEqual(['n1']);
  });

  it('are asked for again soon after a failure, at once after a sleep', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(fetchIceServers).mockImplementation(() => {
      fetched += 1;

      return Promise.reject(new Error('offline'));
    });
    pass(TTL_S * 1000);
    await ensureTurnServers();
    await ensureTurnServers();
    expect(fetched).toBe(2);
    device += HOUR;
    await ensureTurnServers();
    expect(fetched).toBe(3);
    pass(TURN_RETRY_MS);
    await ensureTurnServers();
    expect(fetched).toBe(4);
  });
});

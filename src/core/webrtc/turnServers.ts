import { clockDrift } from '../time/clockDrift.ts';
import { clockJumped } from '../time/clockJumped.ts';
import { fetchIceServers } from '../turn/fetchIceServers.ts';
import { TURN_FETCH_TIMEOUT_MS, TURN_RENEW_EARLY_S, TURN_RETRY_MS, TURN_URL } from './config.ts';

// `until` is on the stopwatch, `drift` tells whether it kept running (see clockDrift): after the device slept, the
// credentials may be long expired while the stopwatch says a minute passed, so they are dropped.
let cached: { servers: RTCIceServer[]; until: number; drift: number } | null = null;
let pending: Promise<void> | null = null;

const fresh = () => cached !== null && performance.now() < cached.until && !clockJumped(cached.drift);

const keep = (servers: RTCIceServer[], ms: number) => {
  cached = { servers, until: performance.now() + ms, drift: clockDrift() };
};

// TURN servers to use for a new connection: none until fetched, or when TURN isn't set up.
export const turnServers = (): RTCIceServer[] => (fresh() ? cached?.servers ?? [] : []);

// Fetches TURN credentials if needed. Never throws: without TURN, direct connections still work.
export const ensureTurnServers = (): Promise<void> => {
  if (!TURN_URL || fresh()) {
    return Promise.resolve();
  }

  pending ??= fetchIceServers(TURN_URL, TURN_FETCH_TIMEOUT_MS)
    .then(({ iceServers, ttl }) => {
      // Refresh early, so a connection that starts or moves now gets credentials with time left.
      keep(iceServers, Math.max(ttl - TURN_RENEW_EARLY_S, 60) * 1000);
    })
    .catch((err: unknown) => {
      console.warn('TURN relay unavailable; direct connections only', err);
      keep([], TURN_RETRY_MS);
    })
    .finally(() => {
      pending = null;
    });

  return pending;
};

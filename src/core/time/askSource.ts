import type { TimeSource } from './config.ts';
import { readTime } from './readTime.ts';
import type { TimeAnswer } from './types.ts';

// Asks one source for the world's time. Its answer is carried to the moment it came by half the round trip (the way
// there and back take about as long). Null when it can't be read; rejects when the request fails or is stopped.
export const askSource = async (source: TimeSource, signal: AbortSignal): Promise<TimeAnswer | null> => {
  const sent = performance.now();
  const response = await fetch(source.url, {
    method: source.head ? 'HEAD' : 'GET',
    // Never a copy: a kept answer carries an old time.
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
  });
  const tick = performance.now();

  if (!response.ok) {
    return null;
  }

  const time = await readTime(source.reading, response);
  const trip = tick - sent;

  return time === null ? null : { world: time + trip / 2, tick, trip };
};

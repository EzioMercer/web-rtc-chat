import { WHOLE_SECOND_MIDDLE_MS } from './config.ts';
import { TimeReading } from './TimeReading.ts';

const TRACE = /^ts=(\d+)(?:\.(\d+))?$/m;

type Answered = { headers: Headers; text: () => Promise<string> };

// The time a source's answer gives (ms since 1970, UTC), or null when it gives none it should.
export const readTime = async (reading: TimeReading, response: Answered): Promise<number | null> => {
  if (reading === TimeReading.DateHeader) {
    const header = response.headers.get('Date');
    const time = header ? Date.parse(header) : NaN;

    return Number.isFinite(time) ? time + WHOLE_SECOND_MIDDLE_MS : null;
  }

  const body = await response.text();

  if (reading === TimeReading.Trace) {
    const match = TRACE.exec(body);

    if (!match) {
      return null;
    }

    const [, seconds, fraction = ''] = match;
    const time = Math.round(Number(`${seconds}.${fraction || '0'}`) * 1000);

    // Only whole seconds given (no fraction, or only zeros).
    return /^0*$/.test(fraction) ? time + WHOLE_SECOND_MIDDLE_MS : time;
  }

  try {
    const parts = JSON.parse(body) as Record<string, unknown>;
    const fields = ['year', 'month', 'day', 'hour', 'minute', 'seconds', 'milliSeconds'].map(name => parts[name]);

    if (!fields.every(Number.isSafeInteger)) {
      return null;
    }

    const [year, month, day, hour, minute, seconds, ms] = fields as number[];

    return Date.UTC(year, month - 1, day, hour, minute, seconds, ms);
  } catch {
    return null;
  }
};

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY_MARGIN_MS, MAX_SKEW_S } from '../../src/core/nostr/config.ts';
import { mailboxDays } from '../../src/core/nostr/mailboxDays.ts';
import { clockState } from '../../src/core/time/clockState.ts';

const MIDNIGHT = Date.UTC(2026, 11, 24);
const before = { ...clockState };

const daysAt = (ms: number) => {
  vi.spyOn(Date, 'now').mockReturnValue(ms);

  return mailboxDays();
};

beforeEach(() => {
  Object.assign(clockState, { world: null, offset: 0 });
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(clockState, before);
});

describe('mailboxDays', () => {
  it('is today only, most of the day', () => {
    expect(daysAt(MIDNIGHT + 12 * 3_600_000)).toEqual(['2026-12-24']);
    expect(daysAt(MIDNIGHT + DAY_MARGIN_MS)).toEqual(['2026-12-24']);
    expect(daysAt(MIDNIGHT - DAY_MARGIN_MS - 1)).toEqual(['2026-12-23']);
  });

  it('is both days around midnight', () => {
    [-DAY_MARGIN_MS, -1, 0, DAY_MARGIN_MS - 1].forEach((shift) => {
      expect(daysAt(MIDNIGHT + shift)).toEqual(['2026-12-23', '2026-12-24']);
    });
  });

  it('covers every note we would accept', () => {
    // Whoever sends it goes by a clock up to MAX_SKEW_S off ours (see openEnvelope), and we look once a minute.
    expect(DAY_MARGIN_MS).toBeGreaterThanOrEqual((MAX_SKEW_S + 60) * 1000);
  });
});

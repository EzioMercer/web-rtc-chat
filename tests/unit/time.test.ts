import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockState } from '../../src/core/time/clockState.ts';
import { FAR_ANSWER_MS, JUMP_MS, SLOW_ANSWER_MS, WHOLE_SECOND_MIDDLE_MS } from '../../src/core/time/config.ts';
import { now } from '../../src/core/time/now.ts';
import { pickAnswer } from '../../src/core/time/pickAnswer.ts';
import { readTime } from '../../src/core/time/readTime.ts';
import { stamp } from '../../src/core/time/stamp.ts';
import { TimeReading } from '../../src/core/time/TimeReading.ts';
import { watchClock } from '../../src/core/time/watchClock.ts';

const answer = (world: number, tick: number, trip: number) => ({ world, tick, trip });

const response = (body: string, date?: string) => ({
  headers: new Headers(date ? { Date: date } : {}),
  text: () => Promise.resolve(body),
});

describe('pickAnswer', () => {
  it('has nothing to say without answers', () => {
    expect(pickAnswer([])).toBeNull();
    expect(pickAnswer([answer(NaN, 1, 1), answer(1, 1, -1)])).toBeNull();
  });

  it('takes the fastest of the answers that agree', () => {
    expect(pickAnswer([answer(1000, 10, 300), answer(1100, 10, 50), answer(1050, 10, 100)])).toBe(1090);
  });

  it('leaves out one far from the others', () => {
    const wrong = answer(10 * FAR_ANSWER_MS, 0, 10);

    expect(pickAnswer([wrong, answer(1000, 0, 200), answer(1200, 0, 300)])).toBe(1000);
  });

  it('takes the faster of two that disagree', () => {
    expect(pickAnswer([answer(10 * FAR_ANSWER_MS, 0, 400), answer(1000, 0, 300)])).toBe(1000);
  });

  it('uses a slow answer only when nothing faster came', () => {
    expect(pickAnswer([answer(1000, 0, SLOW_ANSWER_MS + 500)])).toBe(1000);
    expect(pickAnswer([answer(1000, 0, SLOW_ANSWER_MS + 1), answer(1500, 0, SLOW_ANSWER_MS)])).toBe(1500);
  });
});

describe('readTime', () => {
  it('reads Cloudflare\'s trace', async () => {
    expect(await readTime(TimeReading.Trace, response('fl=1\nts=1796854588.123\nip=1'))).toBe(1796854588123);
    // Whole seconds only: the second's middle.
    expect(await readTime(TimeReading.Trace, response('ts=1796854588.000'))).toBe(1796854588500);
    expect(await readTime(TimeReading.Trace, response('ts=1796854588'))).toBe(1796854588500);
    expect(await readTime(TimeReading.Trace, response('ts=1796854588.050'))).toBe(1796854588050);
    expect(await readTime(TimeReading.Trace, response('fl=1\nip=1'))).toBeNull();
    expect(await readTime(TimeReading.Trace, response('ts=abc'))).toBeNull();
  });

  it('reads a Date header to the middle of its second', async () => {
    const date = 'Sat, 12 Dec 2026 10:00:00 GMT';

    expect(await readTime(TimeReading.DateHeader, response('', date))).toBe(Date.parse(date) + WHOLE_SECOND_MIDDLE_MS);
    expect(await readTime(TimeReading.DateHeader, response(''))).toBeNull();
    expect(await readTime(TimeReading.DateHeader, response('', 'yesterday'))).toBeNull();
  });

  it('reads timeapi.io\'s parts', async () => {
    const parts = { year: 2026, month: 12, day: 12, hour: 10, minute: 5, seconds: 7, milliSeconds: 89 };

    expect(await readTime(TimeReading.TimeApi, response(JSON.stringify(parts))))
      .toBe(Date.UTC(2026, 11, 12, 10, 5, 7, 89));
    expect(await readTime(TimeReading.TimeApi, response(JSON.stringify({ ...parts, day: '12' })))).toBeNull();
    expect(await readTime(TimeReading.TimeApi, response('<html>'))).toBeNull();
  });
});

describe('the clock', () => {
  let device = 0;
  let stopwatch = 0;

  beforeEach(() => {
    device = 1_000_000;
    stopwatch = 100;
    vi.spyOn(Date, 'now').mockImplementation(() => device);
    vi.spyOn(performance, 'now').mockImplementation(() => stopwatch);
    Object.assign(clockState, { world: null, tick: 0, offset: 0, drift: device - stopwatch, lastWorld: 0 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stands in with the device clock and the last difference until a check', () => {
    clockState.offset = 500;
    expect(now()).toBe(1_000_500);
    expect(stamp()).toEqual({ at: 1_000_500, unsure: { page: clockState.page, tick: 100 } });
  });

  it('keeps the world\'s time with the stopwatch, whatever the device clock does', () => {
    Object.assign(clockState, { world: 5_000_000, tick: 100 });
    device += 3_600_000;
    stopwatch += 1000;
    expect(now()).toBe(5_001_000);
    expect(stamp()).toEqual({ at: 5_001_000 });
  });

  it('notices nothing while the two run together', () => {
    device += 60_000;
    stopwatch += 60_000;
    expect(watchClock()).toBe(false);
  });

  it('keeps the world\'s time when the device clock is set back', () => {
    Object.assign(clockState, { world: 5_000_000, tick: 100 });
    device -= 3_600_000;
    stopwatch += 1000;
    expect(watchClock()).toBe(true);
    expect(clockState.world).toBe(5_000_000);
    expect(now()).toBe(5_001_000);
    expect(clockState.offset).toBe(5_001_000 - device);
  });

  it('stops trusting the stopwatch when the device clock goes ahead (a sleep or a change)', () => {
    Object.assign(clockState, { world: 5_000_000, tick: 100, offset: 4_000_000 });
    device += JUMP_MS + 60_000;
    stopwatch += 1000;
    expect(watchClock()).toBe(true);
    expect(clockState.world).toBeNull();
    expect(clockState.lastWorld).toBe(5_001_000);
    expect(now()).toBe(device + 4_000_000);
    expect(stamp().unsure?.low).toBe(5_001_000);
  });
});

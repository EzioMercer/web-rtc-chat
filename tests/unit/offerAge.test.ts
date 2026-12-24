import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockState } from '../../src/core/time/clockState.ts';
import { KEPT_TOGETHER_MS, OLD_OFFER_S } from '../../src/core/signaling/config.ts';
import { OfferAge, offerAge } from '../../src/core/signaling/offerAge.ts';
import { ANSWER_TIMEOUT_MS } from '../../src/core/webrtc/config.ts';

const before = { ...clockState };
let contact = 0;
let id = '';

const seconds = () => Date.now() / 1000;

beforeAll(() => {
  vi.useFakeTimers();
});

afterAll(() => {
  vi.useRealTimers();
  Object.assign(clockState, before);
});

beforeEach(() => {
  Object.assign(clockState, { world: null, offset: 0 });
  contact += 1;
  id = `c${contact}`;
});

describe('offerAge', () => {
  it('is fresh while the attempt it belongs to may still go on', () => {
    expect(OLD_OFFER_S * 1000).toBeGreaterThan(ANSWER_TIMEOUT_MS);
    expect(offerAge(id, 'a', seconds() - OLD_OFFER_S)).toBe(OfferAge.Fresh);
    expect(offerAge(id, 'b', seconds())).toBe(OfferAge.Fresh);
  });

  it('is old when a relay kept it, but not once the same attempt asks again: then our clocks differ', () => {
    const behind = seconds() - OLD_OFFER_S - 60;

    expect(offerAge(id, 'a', behind)).toBe(OfferAge.Old);
    expect(offerAge(id, 'a', behind + 2)).toBe(OfferAge.Fresh);
    expect(offerAge(id, 'b', behind + 20)).toBe(OfferAge.Old);
  });

  it('is overtaken when a newer one came just before, as relays hand over what they kept', () => {
    const now = seconds();

    expect(offerAge(id, 'c', now - 10)).toBe(OfferAge.Fresh);
    expect(offerAge(id, 'b', now - 30)).toBe(OfferAge.Overtaken);
    expect(offerAge(id, 'a', now - 200)).toBe(OfferAge.Overtaken);
    expect(offerAge('someone else', 'a', now - 200)).toBe(OfferAge.Old);
  });

  it('isn\'t overtaken much later: their clock was set back', () => {
    offerAge(id, 'a', seconds() + 100);
    vi.advanceTimersByTime(KEPT_TOGETHER_MS);
    expect(offerAge(id, 'b', seconds())).toBe(OfferAge.Fresh);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import {
  RETRY_AWAY,
  RETRY_BACK_MS,
  RETRY_PAUSES_MS,
  RETRY_SPREAD_MS,
  RETRY_UNSENT_MS,
} from '../../src/core/webrtc/config.ts';
import { MAX_SKEW_S } from '../../src/core/nostr/config.ts';
import { retryPause } from '../../src/core/webrtc/retryPause.ts';
import { AppPhase } from '../../src/store/app/types.ts';
import { SessionStatus } from '../../src/store/sessions/types.ts';
import { connectWaiting } from '../../src/store/thunks/chat/connectWaiting.ts';
import { connectContact } from '../../src/store/thunks/contact/connectContact.ts';
import { tries } from '../../src/store/thunks/contact/tries.ts';

vi.mock('../../src/store/thunks/contact/connectContact.ts', () => ({
  connectContact: vi.fn((id: string) => ({ id })),
}));

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LONGEST = RETRY_PAUSES_MS[RETRY_PAUSES_MS.length - 1];

vi.useFakeTimers();
vi.stubGlobal('window', globalThis);

const contact = (id: string, seen: number | null = 0, more = {}) => ({
  id,
  blocked: false,
  lastConnected: seen === null ? null : Date.now() - seen,
  ...more,
});

const text = (id: string) => ({ kind: MessageKind.Text, id, from: MessageAuthor.Me, text: 'hi', at: 1, pending: true });

type Case = {
  // Whoever has a text of ours to get.
  waiting?: string[];
  // The open chat.
  selected?: string;
  status?: Record<string, SessionStatus>;
  app?: { phase?: AppPhase; paused?: boolean; online?: boolean };
  atMost?: number;
};

const run = (
  list: ReturnType<typeof contact>[],
  { waiting = [], selected, status = {}, app, atMost }: Case,
) => {
  const state = {
    app: { phase: AppPhase.Ready, paused: false, online: true, ...app },
    contacts: { list },
    chat: {
      conversations: Object.fromEntries(waiting.map(id => [id, [text('t')]])),
      waiting: Object.fromEntries(waiting.map(id => [id, ['t']])),
      pins: {},
    },
    sessions: { status },
    ui: { selected: selected ?? null },
  };
  const thunk = connectWaiting(atMost) as unknown as (dispatch: () => void, getState: () => typeof state) => void;

  thunk(() => undefined, () => state);
};

const tried = () => vi.mocked(connectContact).mock.calls.map(([id]) => id);

beforeEach(() => {
  vi.runAllTimers();
  vi.mocked(connectContact).mockClear();
  tries.clear();
});

describe('retryPause', () => {
  it('grows to a few minutes, shorter than relays keep a note and we accept it', () => {
    const pauses = [1, 2, 3, 4, 50].map(count => retryPause({ count, at: 0, sent: true }, 0, true));

    expect(pauses).toEqual([...RETRY_PAUSES_MS, LONGEST, LONGEST]);
    expect(LONGEST).toBeLessThan(MAX_SKEW_S * 1000 - 30_000);
  });

  it('is short when no relay took the request', () => {
    expect(retryPause({ count: 9, at: 0, sent: false }, 30 * DAY, false)).toBe(RETRY_UNSENT_MS);
  });

  it('is longer for someone away for days, unless their chat is open', () => {
    const last = { count: 9, at: 0, sent: true };

    expect(retryPause(last, DAY - 1, false)).toBe(LONGEST);
    expect(retryPause(last, DAY, false)).toBe(RETRY_AWAY[0].pause);
    expect(retryPause(last, 8 * DAY, false)).toBe(RETRY_AWAY[1].pause);
    expect(retryPause(last, 8 * DAY, true)).toBe(LONGEST);
  });
});

describe('connectWaiting', () => {
  it('tries whoever something waits for, and the open chat\'s contact, nobody else', () => {
    run([contact('a'), contact('b'), contact('c')], { waiting: ['a'], selected: 'c' });
    vi.runAllTimers();
    expect(tried().sort()).toEqual(['a', 'c']);
  });

  it('tries nobody while locked, paused or offline', () => {
    [{ phase: AppPhase.Locked }, { paused: true }, { online: false }].forEach(app => (
      run([contact('a')], { waiting: ['a'], app })
    ));
    vi.runAllTimers();
    expect(tried()).toEqual([]);
  });

  it('leaves out who is connected or blocked, but not one whose Delete chat for everyone still waits', () => {
    run([
      contact('a'),
      contact('b', 0, { blocked: true }),
      contact('c', 0, { blocked: true, clearChat: 'r1' }),
    ], { waiting: ['a', 'b'], status: { a: SessionStatus.Connected } });
    vi.runAllTimers();
    expect(tried()).toEqual(['c']);
  });

  it('starts them one after another, those we were connected to last first', () => {
    run([contact('a', 3 * DAY), contact('b', null), contact('c', MINUTE)], { waiting: ['a', 'b', 'c'] });
    expect(tried()).toEqual(['c']);
    // The next look, meanwhile, doesn't try them twice.
    tries.set('c', { count: 1, at: performance.now(), sent: true });
    run([contact('a', 3 * DAY), contact('b', null), contact('c', MINUTE)], { waiting: ['a', 'b', 'c'] });
    vi.advanceTimersByTime(RETRY_SPREAD_MS);
    expect(tried()).toEqual(['c', 'a']);
    vi.runAllTimers();
    expect(tried()).toEqual(['c', 'a', 'b']);
  });

  it('waits for the pause since the last try, or less when told so', () => {
    const list = [contact('a')];

    tries.set('a', { count: 3, at: performance.now(), sent: true });
    vi.advanceTimersByTime(LONGEST - 1);
    run(list, { waiting: ['a'] });
    expect(tried()).toEqual([]);
    vi.advanceTimersByTime(1);
    run(list, { waiting: ['a'] });
    expect(tried()).toEqual(['a']);

    // Coming back to the app.
    tries.set('a', { count: 3, at: performance.now(), sent: true });
    vi.advanceTimersByTime(RETRY_BACK_MS - 1);
    run(list, { waiting: ['a'], atMost: RETRY_BACK_MS });
    expect(tried()).toEqual(['a']);
    vi.advanceTimersByTime(1);
    run(list, { waiting: ['a'], atMost: RETRY_BACK_MS });
    expect(tried()).toEqual(['a', 'a']);

    // Back online.
    run(list, { waiting: ['a'], atMost: 0 });
    expect(tried()).toEqual(['a', 'a', 'a']);
  });
});

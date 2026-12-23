import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messageById } from '../../src/core/chat/messageById.ts';
import { seenUpTo } from '../../src/core/chat/seenUpTo.ts';
import { type ChatState, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { chatSnapshot } from '../../src/core/history/chatSnapshot.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { sendControl } from '../../src/core/webrtc/sendControl.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import {
  addNotice,
  chatOpened,
  chatReducer,
  chatsRead,
  conversationEmptied,
  markedUnread,
  messageDeleted,
  messageQueued,
  messagesSeen,
  peerSaw,
  peerTextReceived,
  timesSettled,
  unreadArrived,
} from '../../src/store/chat/chatSlice.ts';
import { unreadCount } from '../../src/store/chat/unreadCount.ts';
import { markChatsRead } from '../../src/store/thunks/seen/markChatsRead.ts';
import { receiveSeen } from '../../src/store/thunks/seen/receiveSeen.ts';
import { seeMessages } from '../../src/store/thunks/seen/seeMessages.ts';
import { tellSeen } from '../../src/store/thunks/seen/tellSeen.ts';
import { messageDelivered } from './helpers/messageDelivered.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';

// The world's time is known in these tests (see the time tests for times stamped while it isn't).
vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));
vi.mock('../../src/core/webrtc/sendControl.ts', () => ({ sendControl: vi.fn(() => true) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.mocked(sendControl).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

const parse = (value: unknown) => parseControl(JSON.stringify(value));

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, seen: {} });

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const list = (state: ChatState) => state.conversations[K] ?? [];

const find = (state: ChatState, id: string) => messageById(state.conversations[K], id) as Message;

// A message of theirs that came a millisecond after the last one, unread as it comes.
const theirs = (state: ChatState, id: string) => {
  vi.advanceTimersByTime(1);

  return run(state, peerTextReceived({ key: K, id, text: id }), unreadArrived({ key: K, id }));
};

// One of ours, confirmed, a millisecond after the last one.
const ours = (state: ChatState, id: string) => {
  vi.advanceTimersByTime(1);

  return run(state, messageQueued({ key: K, id, text: id }), messageDelivered({ key: K, id }));
};

// The store's dispatch and state, enough for the thunks here: a blocked contact or not.
const store = (chat: ChatState, blocked = false) => {
  const state = { chat, contacts: { list: [{ id: K, blocked }] } };

  const dispatch = (action: unknown): unknown => {
    if (typeof action === 'function') {
      return (action as (...args: unknown[]) => unknown)(dispatch, () => state, undefined);
    }

    state.chat = chatReducer(state.chat, action as never);

    return action;
  };

  return { state, dispatch };
};

const told = () => vi.mocked(sendControl).mock.calls.filter(([, message]) => message.t === ControlType.Seen);

describe('the seen signal', () => {
  it('names one of the receiver\'s own messages, nothing else', () => {
    expect(parse({ t: ControlType.Seen, id: 'abc-1', extra: 1 })).toEqual({ t: ControlType.Seen, id: 'abc-1' });
    // `p.` would be one of their own messages on our side: never one of ours.
    expect(parse({ t: ControlType.Seen, id: 'p.abc' })).toBeNull();
    expect(parse({ t: ControlType.Seen, id: 'x'.repeat(65) })).toBeNull();
    expect(parse({ t: ControlType.Seen, id: '' })).toBeNull();
    expect(parse({ t: ControlType.Seen, id: 5 })).toBeNull();
    expect(parse({ t: ControlType.Seen })).toBeNull();
  });
});

describe('seenUpTo', () => {
  const at = (id: string, time: number) => (
    { kind: MessageKind.Text, id, from: MessageAuthor.Me, text: id, at: time }
  ) as Message;

  it('goes by time, and among messages of the same time by place while the point is loaded', () => {
    const chat = [at('a', 1), at('b', 2), at('c', 2), at('d', 3)];

    expect(chat.map(message => seenUpTo(chat, message, { id: 'b', at: 2 }))).toEqual([true, true, false, false]);
    expect(chat.map(message => seenUpTo(chat, message, { id: 'c', at: 2 }))).toEqual([true, true, true, false]);
  });

  it('counts the same time as seen when the point isn\'t loaded', () => {
    const chat = [at('b', 2), at('c', 2), at('d', 3)];

    expect(chat.map(message => seenUpTo(chat, message, { id: 'a', at: 2 }))).toEqual([true, true, false]);
    expect(chat.map(message => seenUpTo(chat, message, { id: 'z', at: 1 }))).toEqual([false, false, false]);
  });
});

describe('what we have seen', () => {
  it('moves the unread start past the message on screen, and tells the newest of theirs up to it', () => {
    let state = theirs(empty(), 'p.1');

    state = theirs(ours(theirs(state, 'p.2'), 'a'), 'p.3');
    expect(unreadCount(list(state), state.unread[K]?.from)).toBe(3);

    // Their second one on screen: the first is seen too.
    state = run(state, messagesSeen({ key: K, id: 'p.2' }));
    expect(state.unread[K]).toEqual({ from: 'p.3' });
    expect(state.seen[K]).toEqual({ mine: 'p.2' });

    // Ours on screen: their newest before it is the one told.
    state = run(state, messagesSeen({ key: K, id: 'a' }));
    expect(state.unread[K]).toEqual({ from: 'p.3' });
    expect(state.seen[K]).toEqual({ mine: 'p.2' });

    state = run(state, messagesSeen({ key: K, id: 'p.3' }));
    expect(state.unread[K]).toBeUndefined();
    expect(state.seen[K]).toEqual({ mine: 'p.3' });
  });

  it('never goes back: an older one on screen changes nothing', () => {
    let state = theirs(theirs(theirs(empty(), 'p.1'), 'p.2'), 'p.3');

    state = run(state, messagesSeen({ key: K, id: 'p.2' }), messagesSeen({ key: K, id: 'p.1' }));
    expect(state.unread[K]).toEqual({ from: 'p.3' });
    expect(state.seen[K]).toEqual({ mine: 'p.2' });

    // Nothing unread: nothing moves.
    state = run(state, messagesSeen({ key: K, id: 'p.3' }));

    const before = state;

    state = run(state, messagesSeen({ key: K, id: 'p.2' }), messagesSeen({ key: K, id: 'missing' }));
    expect(state).toBe(before);
  });

  it('opening the chat takes only the dot away: the count goes as messages come on screen', () => {
    let state = run(theirs(theirs(empty(), 'p.1'), 'p.2'), markedUnread(K));

    state = run(state, chatOpened(K));
    expect(state.unread[K]).toEqual({ from: 'p.1' });
    expect(state.seen[K]).toBeUndefined();
  });

  it('Mark as read sees all of theirs', () => {
    let state = theirs(theirs(empty(), 'p.1'), 'p.2');

    state = run(ours(state, 'a'), markedUnread(K), chatsRead([K]));
    expect(state.unread[K]).toBeUndefined();
    expect(state.seen[K]).toEqual({ mine: 'p.2' });

    // A dot alone: the mark stays where it was.
    state = run(state, markedUnread(K), chatsRead([K]));
    expect(state.seen[K]).toEqual({ mine: 'p.2' });
  });

  it('a deleted first unread one moves the start on, and sees nothing', () => {
    let state = theirs(theirs(empty(), 'p.1'), 'p.2');

    state = run(state, messageDeleted({ key: K, id: 'p.1' }));
    expect(state.unread[K]).toEqual({ from: 'p.2' });
    expect(state.seen[K]).toBeUndefined();
  });

  it('is told once it moves, not again for nothing, and never to a blocked contact', () => {
    const { state, dispatch } = store(theirs(theirs(empty(), 'p.1'), 'p.2'));

    dispatch(seeMessages(K, 'p.1'));
    dispatch(seeMessages(K, 'p.1'));
    expect(told()).toEqual([[K, { t: ControlType.Seen, id: '1' }]]);

    dispatch(markChatsRead([K]));
    expect(told().at(-1)).toEqual([K, { t: ControlType.Seen, id: '2' }]);
    expect(state.chat.seen[K]).toEqual({ mine: 'p.2' });

    vi.mocked(sendControl).mockClear();

    const blocked = store(state.chat, true);

    blocked.dispatch(tellSeen(K));
    expect(told()).toEqual([]);
  });
});

describe('what they have seen', () => {
  it('moves the mark to one of ours, never back', () => {
    let state = ours(ours(ours(empty(), 'a'), 'b'), 'c');

    state = run(state, peerSaw({ key: K, id: 'b' }));
    expect(state.seen[K]).toEqual({ theirs: { id: 'b', at: find(state, 'b').at } });
    expect(list(state).map(message => seenUpTo(list(state), message, state.seen[K].theirs!)))
      .toEqual([true, true, false]);

    state = run(state, peerSaw({ key: K, id: 'a' }));
    expect(state.seen[K].theirs?.id).toBe('b');

    state = run(state, peerSaw({ key: K, id: 'c' }));
    expect(state.seen[K].theirs?.id).toBe('c');
  });

  it('only for one of ours that is here', () => {
    let state = theirs(ours(empty(), 'a'), 'p.b');

    state = run(state, addNotice({ key: K, notice: { key: 'notice.notLoaded' } }));

    const notice = list(state).at(-1)!.id;
    const before = state;

    state = run(state, peerSaw({ key: K, id: 'p.b' }), peerSaw({ key: K, id: notice }), peerSaw({ key: K, id: 'z' }));
    expect(state).toBe(before);
  });

  it('keeps the time of its message once that is settled, and goes with Delete chat', () => {
    let state = run(ours(empty(), 'a'), peerSaw({ key: K, id: 'a' }));
    const point = state.seen[K].theirs!;

    // A message stamped without the world's time gets it later.
    state = { ...state, conversations: { [K]: [{ ...find(state, 'a'), unsure: { page: 'x', tick: 1 } } as Message] } };
    state = run(state, timesSettled({ key: K, times: { a: point.at + 5000 } }));
    expect(state.seen[K].theirs).toEqual({ id: 'a', at: point.at + 5000 });

    state = run(state, conversationEmptied(K));
    expect(state.seen[K]).toBeUndefined();
  });

  it('comes through receiveSeen and is saved with the chat', async () => {
    const { state, dispatch } = store(ours(ours(empty(), 'a'), 'b'));

    await dispatch(receiveSeen(K, { t: ControlType.Seen, id: 'a' }));
    expect(state.chat.seen[K]).toEqual({ theirs: { id: 'a', at: find(state.chat, 'a').at } });
    expect(chatSnapshot(state.chat, K).seen).toBe(state.chat.seen[K]);
  });
});

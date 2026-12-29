import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messageById } from '../../src/core/chat/messageById.ts';
import type { ChatState, Message } from '../../src/core/chat/types.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { chatInfoData } from '../../src/core/history/chatInfoData.ts';
import { MAX_SEEN_IDS } from '../../src/core/webrtc/config.ts';
import { sendKept } from '../../src/core/webrtc/sendKept.ts';
import { sessions } from '../../src/core/webrtc/state.ts';
import { ControlType, type Session } from '../../src/core/webrtc/types.ts';
import {
  addNotice,
  changesDelivered,
  chatOpened,
  chatReducer,
  chatsRead,
  conversationEmptied,
  markedUnread,
  messageDeleted,
  messageMovedToEnd,
  messageQueued,
  messagesSeen,
  peerSaw,
  peerTextReceived,
  unreadArrived,
} from '../../src/store/chat/chatSlice.ts';
import { unreadCount } from '../../src/store/chat/unreadCount.ts';
import { markChatsRead } from '../../src/store/thunks/seen/markChatsRead.ts';
import { receiveSeen } from '../../src/store/thunks/seen/receiveSeen.ts';
import { seeMessages } from '../../src/store/thunks/seen/seeMessages.ts';
import { Permission } from '../../src/core/privacy/types.ts';
import { contactsReducer } from '../../src/store/contacts/contactsSlice.ts';
import { tellSeenChosen } from '../../src/store/settings/settingsSlice.ts';
import { setEveryoneMay } from '../../src/store/thunks/privacy/setEveryoneMay.ts';
import { setExceptions } from '../../src/store/thunks/privacy/setExceptions.ts';
import { sendPending } from '../../src/store/thunks/chat/sendPending.ts';
import { messageDelivered } from './helpers/messageDelivered.ts';
import { parseKept } from './helpers/parseKept.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';
import { newChat } from '../../src/core/chat/newChat.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';
const OTHER = 'c2';

// The world's time is known in these tests (see the time tests for times stamped while it isn't).
vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));
vi.mock('../../src/core/webrtc/sendKept.ts', () => ({ sendKept: vi.fn(() => true) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.mocked(sendKept).mockClear();
  // Connected.
  sessions.set(K, { channel: { readyState: 'open' } } as Session);
});

afterEach(() => {
  vi.useRealTimers();
});

const empty = (): ChatState => ({});

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const list = (state: ChatState) => chatOf(state, K).messages;

const find = (state: ChatState, id: string) => messageById(chatOf(state, K).messages, id) as Message;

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

// The store's dispatch and state, enough for the thunks here: a blocked contact or not, telling or not. The other
// contact is only there to be told or not.
const store = (chat: ChatState, { blocked = false, tellSeen = true } = {}) => {
  const list = [{ id: K, blocked }, { id: OTHER, blocked: false }] as Contact[];
  const state = { chat, contacts: { list }, settings: { tellSeen } };

  const dispatch = (action: unknown): unknown => {
    if (typeof action === 'function') {
      return (action as (...args: unknown[]) => unknown)(dispatch, () => state, undefined);
    }

    if (tellSeenChosen.match(action)) {
      state.settings.tellSeen = action.payload;
    }

    state.chat = chatReducer(state.chat, action as never);
    state.contacts = contactsReducer(state.contacts, action as never);

    return action;
  };

  return { state, dispatch };
};

// The ids each signal sent so far named.
const told = () => vi.mocked(sendKept).mock.calls
  .flatMap(([, signal]) => (signal.t === ControlType.Seen ? [signal.ids] : []));

const delivered = (...ids: string[]) => changesDelivered({ key: K, signals: [{ t: ControlType.Seen, ids }] });

describe('the seen signal', () => {
  it('names some of the receiver\'s own messages, nothing else', () => {
    const seen = (ids: unknown) => parseKept({ t: ControlType.Seen, ids, extra: 1 });

    expect(seen(['abc-1', 'b'])).toEqual({ t: ControlType.Seen, ids: ['abc-1', 'b'] });
    expect(seen(Array(MAX_SEEN_IDS).fill('a'))).not.toBeNull();
    // `p.` would be one of their own messages on our side: never one of ours.
    [['p.abc'], ['a', 'p.abc'], ['x'.repeat(65)], [''], [5], [], 'abc', { 0: 'a' }, undefined]
      .forEach(ids => expect(seen(ids)).toBeNull());
    expect(seen(Array(MAX_SEEN_IDS + 1).fill('a'))).toBeNull();
  });
});

describe('what we have seen', () => {
  const see = (id: string, tell = true) => messagesSeen({ key: K, id, tell });

  it('moves the unread start past the message on screen, and puts each of theirs up to it to be told', () => {
    let state = theirs(empty(), 'p.1');

    state = theirs(ours(theirs(state, 'p.2'), 'a'), 'p.3');
    expect(unreadCount(chatOf(state, K))).toBe(3);

    // Their second one on screen: the first is seen too.
    state = run(state, see('p.2'));
    expect(chatOf(state, K).unread).toEqual({ from: 'p.3' });
    expect(chatOf(state, K).telling).toEqual(['p.1', 'p.2']);

    // Ours on screen: nothing of theirs is new.
    state = run(state, see('a'));
    expect(chatOf(state, K).telling).toEqual(['p.1', 'p.2']);

    state = run(state, see('p.3'));
    expect(chatOf(state, K).unread).toEqual({});
    expect(chatOf(state, K).telling).toEqual(['p.1', 'p.2', 'p.3']);
  });

  it('counts each once: an older one on screen changes nothing', () => {
    let state = theirs(theirs(theirs(empty(), 'p.1'), 'p.2'), 'p.3');

    state = run(state, see('p.2'), see('p.1'));
    expect(chatOf(state, K).unread).toEqual({ from: 'p.3' });
    expect(chatOf(state, K).telling).toEqual(['p.1', 'p.2']);

    state = run(state, see('p.3'));

    const before = state;

    state = run(state, see('p.2'), see('missing'), markedUnread(K), chatsRead({ keys: [K], tell: [K] }));
    expect(chatOf(state, K).telling).toBe(chatOf(before, K).telling);
  });

  it('opening the chat takes only the dot away: the count goes as messages come on screen', () => {
    const state = run(theirs(theirs(empty(), 'p.1'), 'p.2'), markedUnread(K), chatOpened(K));

    expect(chatOf(state, K).unread).toEqual({ from: 'p.1' });
    expect(chatOf(state, K).telling).toEqual([]);
  });

  it('Mark as read sees all of theirs', () => {
    let state = theirs(theirs(empty(), 'p.1'), 'p.2');

    state = run(ours(state, 'a'), markedUnread(K), chatsRead({ keys: [K], tell: [K] }));
    expect(chatOf(state, K).unread).toEqual({});
    expect(chatOf(state, K).telling).toEqual(['p.1', 'p.2']);
  });

  it('a deleted first unread one moves the start on, and sees nothing', () => {
    const state = run(theirs(theirs(empty(), 'p.1'), 'p.2'), messageDeleted({ key: K, id: 'p.1' }));

    expect(chatOf(state, K).unread).toEqual({ from: 'p.2' });
    expect(chatOf(state, K).telling).toEqual([]);
  });

  it('stays to be told until they confirm it, then nothing is left', () => {
    let state = run(theirs(theirs(empty(), 'p.1'), 'p.2'), see('p.2'), delivered('1'));

    expect(chatOf(state, K).telling).toEqual(['p.2']);
    expect(JSON.parse(chatInfoData(chatOf(state, K))!)).toEqual({ telling: ['p.2'] });

    state = run(state, delivered('2', 'unknown'));
    expect(chatOf(state, K).telling).toEqual([]);
    expect(chatInfoData(chatOf(state, K))).toBeNull();
    expect(run(state, delivered('2'))).toBe(state);
  });

  it('goes with Delete chat', () => {
    expect(chatOf(run(theirs(empty(), 'p.1'), see('p.1'), conversationEmptied(K)), K).telling).toEqual([]);
  });
});

describe('telling them', () => {
  it('sends each as it is seen, and all not confirmed when a connection opens', () => {
    const { state, dispatch } = store(theirs(theirs(empty(), 'p.1'), 'p.2'));

    dispatch(seeMessages(K, 'p.1'));
    dispatch(seeMessages(K, 'p.1'));
    expect(told()).toEqual([['1']]);

    dispatch(markChatsRead([K]));
    expect(told()).toEqual([['1'], ['2']]);

    dispatch(delivered('1'));
    dispatch(sendPending(K));
    expect(told().slice(2)).toEqual([['2']]);

    dispatch(delivered('2'));
    dispatch(sendPending(K));
    expect(told()).toHaveLength(3);
    expect(chatOf(state.chat, K).telling).toEqual([]);
  });

  it('goes in several when there are many', () => {
    const ids = Array.from({ length: MAX_SEEN_IDS + 1 }, (_, i) => `p.${i}`);
    const { dispatch } = store({ [K]: { ...newChat(), telling: ids } });

    dispatch(sendPending(K));
    expect(told().map(sent => sent.length)).toEqual([MAX_SEEN_IDS, 1]);
  });

  it('a blocked contact is told nothing yet', () => {
    const { state, dispatch } = store(theirs(empty(), 'p.1'), { blocked: true });

    dispatch(seeMessages(K, 'p.1'));
    expect(told()).toEqual([]);
    expect(chatOf(state.chat, K).telling).toEqual(['p.1']);
  });

  it('off: read here, but never told, also not once it is on again', () => {
    const { state, dispatch } = store(theirs(theirs(theirs(empty(), 'p.1'), 'p.2'), 'p.3'), { tellSeen: false });

    dispatch(seeMessages(K, 'p.1'));
    dispatch(markChatsRead([K]));
    expect(chatOf(state.chat, K).unread).toEqual({});

    dispatch(setEveryoneMay(Permission.ReadMarks, true));
    dispatch(sendPending(K));
    expect(told()).toEqual([]);

    state.chat = theirs(state.chat, 'p.4');
    dispatch(seeMessages(K, 'p.4'));
    expect(told()).toEqual([['4']]);
  });

  it('turning it off drops what was still to be told; theirs still counts', async () => {
    const { state, dispatch } = store(theirs(ours(empty(), 'a'), 'p.1'));

    dispatch(seeMessages(K, 'p.1'));
    dispatch(setEveryoneMay(Permission.ReadMarks, false));
    expect(chatOf(state.chat, K).telling).toEqual([]);

    await dispatch(receiveSeen(K, { t: ControlType.Seen, ids: ['a'] }));
    expect(find(state.chat, 'a')).toMatchObject({ seen: true });
  });
});

describe('telling all but some, or only some', () => {
  const { ReadMarks } = Permission;

  // Both chats with one of theirs to see, and one seen that isn't confirmed.
  const both = (): ChatState => {
    const one = { ...chatOf(theirs(empty(), 'p.1'), K), telling: ['p.0'] };

    return { [K]: one, [OTHER]: one };
  };

  const telling = (chat: ChatState) => [K, OTHER].map(key => chatOf(chat, key).telling);

  it('all but one: it isn\'t told of what is read, nor of what still waited', () => {
    const { state, dispatch } = store(both());

    dispatch(setExceptions(ReadMarks, [K]));
    expect(telling(state.chat)).toEqual([[], ['p.0']]);

    dispatch(markChatsRead([K, OTHER]));
    expect(telling(state.chat)).toEqual([[], ['p.0', 'p.1']]);
    expect(chatOf(state.chat, K).unread).toEqual({});
  });

  it('only one: it goes on being told, the others stop', () => {
    const { state, dispatch } = store(both());

    // An exception to Nobody counts only once Nobody is chosen.
    dispatch(setEveryoneMay(ReadMarks, false));
    dispatch(setExceptions(ReadMarks, [K]));
    expect(telling(state.chat)).toEqual([[], []]);

    dispatch(seeMessages(K, 'p.1'));
    dispatch(seeMessages(OTHER, 'p.1'));
    expect(telling(state.chat)).toEqual([['p.1'], []]);
    expect(told()).toEqual([['1']]);

    dispatch(setEveryoneMay(ReadMarks, true));
    dispatch(setEveryoneMay(ReadMarks, false));
    expect(telling(state.chat)).toEqual([['p.1'], []]);
  });

  it('one who was told as the only one, but may not with the others', () => {
    const { state, dispatch } = store(both());

    dispatch(setExceptions(ReadMarks, [K]));
    dispatch(setEveryoneMay(ReadMarks, false));
    dispatch(setExceptions(ReadMarks, [K]));
    dispatch(seeMessages(K, 'p.1'));
    expect(chatOf(state.chat, K).telling).toEqual(['p.1']);

    dispatch(setEveryoneMay(ReadMarks, true));
    expect(chatOf(state.chat, K).telling).toEqual([]);
  });
});

describe('what they have seen', () => {
  const seenOnes = (state: ChatState) => list(state)
    .filter(message => 'seen' in message && message.seen).map(message => message.id);

  it('marks each of ours they name, and only those', () => {
    let state = ours(ours(ours(empty(), 'a'), 'b'), 'c');

    state = run(state, peerSaw({ key: K, ids: ['c', 'a'] }));
    expect(seenOnes(state)).toEqual(['a', 'c']);
    // A copy changes nothing.
    expect(run(state, peerSaw({ key: K, ids: ['a'] }))).toBe(state);
  });

  it('only ours that are here', () => {
    let state = run(theirs(ours(empty(), 'a'), 'p.b'), addNotice({ key: K, notice: { key: 'notice.notLoaded' } }));
    const before = state;

    state = run(state, peerSaw({ key: K, ids: ['p.b', list(state).at(-1)!.id, 'z'] }));
    expect(state).toBe(before);
  });

  it('one sent again at the end wasn\'t seen there yet', () => {
    const state = run(ours(empty(), 'a'), peerSaw({ key: K, ids: ['a'] }), messageMovedToEnd({ key: K, id: 'a' }));

    expect(seenOnes(state)).toEqual([]);
  });
});

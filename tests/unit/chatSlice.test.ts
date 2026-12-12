import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ChatState,
  FileError,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
} from '../../src/core/chat/types.ts';
import { MARKER_MARGIN_MS, RESEND_MS } from '../../src/core/webrtc/config.ts';
import {
  addNotice,
  chatReducer,
  chatsRead,
  connectionLost,
  conversationCleared,
  fileAdded,
  fileCompleted,
  fileProgress,
  fileWaiting,
  historyLoaded,
  locationAdded,
  locationChanged,
  markedUnread,
  messageDelivered,
  messageDeleted,
  messageMovedToEnd,
  messageQueued,
  messagesExpired,
  messagesSent,
  peerLocationReceived,
  peerTextReceived,
  unreadArrived,
  unreadSeen,
  messagesLoaded,
} from '../../src/store/chat/chatSlice.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {} });

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const messages = (state: ChatState) => state.conversations[K] ?? [];

const byId = (state: ChatState, id: string) => messages(state).find(message => message.id === id);

// Their text, coming at `at` (our clock).
const peerText = (id: string, at = NOW, replyTo?: string) => {
  vi.setSystemTime(at);

  return peerTextReceived({ key: K, id, text: id, replyTo });
};

// The world's time is known in these tests (see the time tests for times stamped while it isn't).
vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('texts and the waiting list', () => {
  it('ours waits until it is confirmed', () => {
    let state = run(empty(), messageQueued({ key: K, id: 'a', text: 'hi' }));

    expect(byId(state, 'a')).toMatchObject({ pending: true, from: MessageAuthor.Me });
    expect(state.waiting[K]).toEqual(['a']);

    state = run(state, messagesSent({ key: K, ids: ['a'] }));
    expect(byId(state, 'a')).toMatchObject({ sent: true, tried: true });

    state = run(state, connectionLost(K));
    expect(byId(state, 'a')?.kind === MessageKind.Text && byId(state, 'a')).not.toHaveProperty('sent');

    state = run(state, messageDelivered({ key: K, id: 'a' }));
    expect(byId(state, 'a')).not.toHaveProperty('pending');
    expect(state.waiting[K]).toBeUndefined();
  });

  it('theirs and the app\'s notes never wait', () => {
    const state = run(empty(), peerText('p.x'), addNotice({ key: K, notice: { key: 'notice.callEnded' } }));

    expect(messages(state)).toHaveLength(2);
    expect(state.waiting[K]).toBeUndefined();
  });

  it('a confirmation of theirs, or of an unknown id, changes nothing', () => {
    const before = run(empty(), peerText('p.x'));

    expect(run(before, messageDelivered({ key: K, id: 'p.x' }))).toBe(before);
    expect(run(before, messageDelivered({ key: K, id: 'nope' }))).toBe(before);
  });

  it('ours is given up after RESEND_MS, and Send again puts it at the end', () => {
    let state = run(empty(), messageQueued({ key: K, id: 'a', text: 'hi' }), peerText('p.x', NOW + 1));

    state = run(state, messagesExpired(NOW + RESEND_MS - 1));
    expect(byId(state, 'a')).not.toHaveProperty('unsent');

    state = run(state, messagesExpired(NOW + RESEND_MS));
    expect(byId(state, 'a')).toMatchObject({ unsent: true, pending: true });
    expect(state.waiting[K]).toBeUndefined();

    vi.setSystemTime(NOW + RESEND_MS + 5);
    state = run(state, messageMovedToEnd({ key: K, id: 'a' }));
    expect(messages(state).map(message => message.id)).toEqual(['p.x', 'a']);
    expect(byId(state, 'a')).toMatchObject({ pending: true, at: NOW + RESEND_MS + 5 });
    expect(byId(state, 'a')).not.toHaveProperty('unsent');
    expect(state.waiting[K]).toEqual(['a']);
  });

  it('every message joins at the end as it comes, its time never before the one above it', () => {
    const state = run(
      empty(),
      peerText('p.1', NOW),
      messageQueued({ key: K, id: 'a', text: 'a' }),
      peerText('p.3', NOW + 30),
      // The device clock went back: it keeps the order, with the time above it.
      peerText('p.2', NOW + 10),
    );

    expect(messages(state).map(message => [message.id, message.at])).toEqual([
      ['p.1', NOW],
      ['a', NOW],
      ['p.3', NOW + 30],
      ['p.2', NOW + 30],
    ]);
  });
});

describe('deleting', () => {
  it('theirs leaves a marker until their retries are over', () => {
    let state = run(empty(), peerText('p.x', NOW - 1000), messageDeleted({ key: K, id: 'p.x' }));
    const until = NOW - 1000 + RESEND_MS + MARKER_MARGIN_MS;

    expect(byId(state, 'p.x')).toEqual({
      kind: MessageKind.Deleted,
      id: 'p.x',
      from: MessageAuthor.Peer,
      at: NOW - 1000,
      until,
    });
    expect(state.waiting[K]).toEqual(['p.x']);

    state = run(state, messagesExpired(until - 1));
    expect(byId(state, 'p.x')).toBeDefined();

    state = run(state, messagesExpired(until));
    expect(messages(state)).toEqual([]);
    expect(state.waiting[K]).toBeUndefined();
  });

  it('ours goes at once', () => {
    const state = run(empty(), messageQueued({ key: K, id: 'a', text: 'hi' }), messageDeleted({ key: K, id: 'a' }));

    expect(messages(state)).toEqual([]);
    expect(state.waiting[K]).toBeUndefined();
  });

  it('replies forget a deleted message, and it forgets them', () => {
    let state = run(empty(), peerText('p.q'), messageQueued({ key: K, id: 'r', text: 'answer', replyTo: 'p.q' }));

    expect(byId(state, 'p.q')).toMatchObject({ replies: ['r'] });
    expect(byId(state, 'r')).toMatchObject({ replyTo: 'p.q' });

    state = run(state, messageDeleted({ key: K, id: 'r' }));
    expect(byId(state, 'p.q')).not.toHaveProperty('replies');

    state = run(state, messageQueued({ key: K, id: 's', text: 'again', replyTo: 'p.q' }), messageDeleted({
      key: K,
      id: 'p.q',
    }));
    expect(byId(state, 's')).not.toHaveProperty('replyTo');
  });

  it('a reply to a message that isn\'t there comes as a normal one', () => {
    const state = run(empty(), peerText('p.r', NOW, 'gone'));

    expect(byId(state, 'p.r')).not.toHaveProperty('replyTo');
  });
});

describe('unread', () => {
  it('starts at their first unseen message and moves on when it is deleted', () => {
    let state = run(empty(), peerText('p.0', NOW), peerText('p.1', NOW + 1), unreadArrived({ key: K, id: 'p.1' }));

    expect(state.unread[K]).toEqual({ from: 'p.1' });

    // Later ones join after it: the first unseen one stays.
    state = run(state, peerText('p.2', NOW + 2), unreadArrived({ key: K, id: 'p.2' }));
    expect(state.unread[K]).toEqual({ from: 'p.1' });

    state = run(state, messageDeleted({ key: K, id: 'p.1' }));
    expect(state.unread[K]).toEqual({ from: 'p.2' });

    state = run(state, messageDeleted({ key: K, id: 'p.2' }));
    expect(state.unread[K]).toBeUndefined();
  });

  it('a dot stays when the chat is seen again, and goes when it is read', () => {
    let state = run(empty(), peerText('p.1'), unreadArrived({ key: K, id: 'p.1' }), markedUnread(K));

    state = run(state, unreadSeen(K));
    expect(state.unread[K]).toEqual({ dot: true });

    state = run(state, chatsRead([K]));
    expect(state.unread[K]).toBeUndefined();
  });
});

describe('files', () => {
  const file = (status: FileStatus) => fileAdded({
    key: K,
    file: {
      id: 'f',
      from: MessageAuthor.Me,
      name: 'a.txt',
      size: 10,
      mime: 'text/plain',
      url: null,
      transferred: 0,
      status,
      at: NOW,
    },
  });

  it('ours waits until it is done', () => {
    let state = run(empty(), file(FileStatus.Transferring));

    expect(state.waiting[K]).toEqual(['f']);

    state = run(state, fileProgress({ key: K, id: 'f', transferred: 5 }), fileWaiting({ key: K, id: 'f' }));
    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Waiting, transferred: 0, tried: true });

    state = run(state, fileCompleted({ key: K, id: 'f', url: 'blob:x' }));
    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Done, transferred: 10, url: 'blob:x' });
    expect(state.waiting[K]).toBeUndefined();
  });

  it('one still waiting after RESEND_MS fails', () => {
    const state = run(empty(), file(FileStatus.Waiting), messagesExpired(NOW + RESEND_MS));

    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Failed, error: FileError.NotSent });
    expect(state.waiting[K]).toBeUndefined();
  });
});

describe('live locations', () => {
  const ours = locationAdded({
    key: K,
    message: {
      kind: MessageKind.Location,
      id: 'l',
      from: MessageAuthor.Me,
      lat: 1,
      lng: 2,
      at: NOW,
      liveUntil: NOW + 60_000,
      updatedAt: NOW,
      pending: true,
    },
  });

  it('ours waits while it runs, and its early stop until it is confirmed', () => {
    let state = run(empty(), ours, messageDelivered({ key: K, id: 'l' }));

    expect(state.waiting[K]).toEqual(['l']);

    state = run(state, locationChanged({
      key: K,
      id: 'l',
      change: { liveUntil: NOW, updatedAt: NOW, stopUntil: NOW + 60_000 },
    }));
    expect(state.waiting[K]).toEqual(['l']);

    state = run(state, messageDelivered({ key: K, id: 'l', stop: true }));
    expect(byId(state, 'l')).not.toHaveProperty('stopUntil');
    expect(state.waiting[K]).toBeUndefined();
  });

  it('a deleted one keeps its unconfirmed stop in a marker, which goes once confirmed', () => {
    let state = run(empty(), ours, messageDelivered({ key: K, id: 'l' }), locationChanged({
      key: K,
      id: 'l',
      change: { lat: 5, lng: 6, liveUntil: NOW, updatedAt: NOW, stopUntil: NOW + 60_000 },
    }), messageDeleted({ key: K, id: 'l' }));

    expect(byId(state, 'l')).toEqual({
      kind: MessageKind.Deleted,
      id: 'l',
      from: MessageAuthor.Me,
      at: NOW,
      until: NOW + 60_000,
      stop: { lat: 5, lng: 6 },
    });

    state = run(state, messageDelivered({ key: K, id: 'l', stop: true }));
    expect(messages(state)).toEqual([]);
    expect(state.waiting[K]).toBeUndefined();
  });

  it('one never confirmed ends when it is given up', () => {
    const state = run(empty(), ours, messagesExpired(NOW + RESEND_MS));

    expect(byId(state, 'l')).toMatchObject({ unsent: true, liveUntil: NOW + 60_000 });
    expect(state.waiting[K]).toBeUndefined();
  });

  it('theirs waits while it runs and leaves the list once it ended', () => {
    let state = run(empty(), peerLocationReceived({
      key: K,
      message: {
        kind: MessageKind.Location,
        id: 'p.l',
        from: MessageAuthor.Peer,
        lat: 1,
        lng: 2,
        at: NOW,
        liveUntil: NOW + 1000,
      },
    }));

    expect(state.waiting[K]).toEqual(['p.l']);

    state = run(state, messagesExpired(NOW + 1000));
    expect(state.waiting[K]).toBeUndefined();
  });
});

describe('whole chats', () => {
  it('are loaded and cleared', () => {
    const loaded: Message[] = [{ kind: MessageKind.Text, id: 'a', from: MessageAuthor.Me, text: 'x', at: NOW }];
    let state = run(empty(), historyLoaded({
      conversations: { [K]: loaded },
      unread: { [K]: { dot: true } },
      waiting: { [K]: ['a'] },
      gaps: { [K]: ['a'] },
    }));

    expect(messages(state)).toEqual(loaded);

    state = run(state, conversationCleared(K));
    expect(state).toEqual(empty());
  });
});

describe('a chat read in pages', () => {
  const text = (id: string, at = NOW): Message => ({
    kind: MessageKind.Text,
    id,
    from: MessageAuthor.Peer,
    text: id,
    at,
  });

  it('takes a page as it was merged', () => {
    const state = run(empty(), messagesLoaded({ key: K, messages: [text('a'), text('b')], gaps: ['a'] }));

    expect(messages(state).map(message => message.id)).toEqual(['a', 'b']);
    expect(state.gaps[K]).toEqual(['a']);
    expect(run(state, messagesLoaded({ key: K, messages: [text('a'), text('b')], gaps: [] })).gaps[K]).toBeUndefined();
  });

  it('puts a new message at the end, after the stretches with gaps', () => {
    let state = run(empty(), messagesLoaded({ key: K, messages: [text('a', NOW - 100), text('b', NOW)], gaps: ['a'] }));

    state = run(state, peerText('w', NOW - 500));
    expect(messages(state).map(message => message.id)).toEqual(['a', 'b', 'w']);
    expect(state.gaps[K]).toEqual(['a']);
  });

  it('moves the gap to the next message when one with a gap before it goes', () => {
    let state = run(
      empty(),
      messagesLoaded({ key: K, messages: [text('x'), text('p.a'), text('b')], gaps: ['x', 'p.a'] }),
    );

    state = run(state, messageDeleted({ key: K, id: 'p.a' }));
    // Theirs leaves a marker in its place: the gap stays with it.
    expect(state.gaps[K]).toEqual(['x', 'p.a']);

    state = run(state, messagesExpired(NOW + 365 * 24 * 3600000));
    expect(messages(state).map(message => message.id)).toEqual(['x', 'b']);
    expect(state.gaps[K]).toEqual(['x', 'b']);
  });

  it('forgets the gaps with the chat', () => {
    const state = run(empty(), messagesLoaded({ key: K, messages: [text('a')], gaps: ['a'] }), conversationCleared(K));

    expect(state.gaps[K]).toBeUndefined();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ChatState,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
} from '../../src/core/chat/types.ts';
import {
  addNotice,
  changesDelivered,
  chatReducer,
  chatOpened,
  chatsRead,
  connectionLost,
  conversationCleared,
  conversationEmptied,
  fileAdded,
  fileCompleted,
  fileFailed,
  fileProgress,
  fileWaiting,
  historyLoaded,
  locationAdded,
  locationChanged,
  markedUnread,
  markersPassed,
  messageDeleted,
  messageMovedToEnd,
  messageQueued,
  messagesExpired,
  messagesSent,
  peerLocationReceived,
  peerTextReceived,
  unreadArrived,
  messagesLoaded,
} from '../../src/store/chat/chatSlice.ts';
import { toTheirId } from '../../src/core/chat/toTheirId.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { messageDelivered } from './helpers/messageDelivered.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';

const empty = (): ChatState => ({});

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const messages = (state: ChatState) => chatOf(state, K).messages;

const byId = (state: ChatState, id: string) => messages(state).find(message => message.id === id);

// Their text, coming at `at` (our clock).
const peerText = (id: string, at = NOW, replyTo?: string) => {
  vi.setSystemTime(at);

  return peerTextReceived({ key: K, id, text: id, replyTo });
};

// The world's time is known in these tests (see the time tests for times stamped while it isn't).
vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));

// The message's id here: it goes by the one it has there.
const deleteDelivered = (id: string) => changesDelivered({
  key: K,
  signals: [{ t: ControlType.Delete, id: toTheirId(id) }],
});

const stopDelivered = (id: string) => changesDelivered({
  key: K,
  signals: [{ t: ControlType.LocationStop, id, lat: 1, lng: 2 }],
});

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
    expect(chatOf(state, K).waiting).toEqual(['a']);

    state = run(state, messagesSent({ key: K, ids: ['a'] }));
    expect(byId(state, 'a')).toMatchObject({ sent: true, tried: true });

    state = run(state, connectionLost(K));
    expect(byId(state, 'a')?.kind === MessageKind.Text && byId(state, 'a')).not.toHaveProperty('sent');

    state = run(state, messageDelivered({ key: K, id: 'a' }));
    expect(byId(state, 'a')).not.toHaveProperty('pending');
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('theirs and the app\'s notes never wait', () => {
    const state = run(empty(), peerText('p.x'), addNotice({ key: K, notice: { key: 'notice.callEnded' } }));

    expect(messages(state)).toHaveLength(2);
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('a confirmation of theirs, or of an unknown id, changes nothing', () => {
    const before = run(empty(), peerText('p.x'));

    expect(run(before, messageDelivered({ key: K, id: 'p.x' }))).toBe(before);
    expect(run(before, messageDelivered({ key: K, id: 'nope' }))).toBe(before);
  });

  it('ours waits until it is confirmed, however long that takes', () => {
    const year = 365 * 24 * 3600_000;
    let state = run(empty(), messageQueued({ key: K, id: 'a', text: 'hi' }), peerText('p.x', NOW + 1));

    state = run(state, messagesExpired(NOW + year));
    expect(byId(state, 'a')).toMatchObject({ pending: true });
    expect(chatOf(state, K).waiting).toEqual(['a']);

    state = run(state, messageDelivered({ key: K, id: 'a' }));
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('Send again puts a failed file of ours at the end, its time now', () => {
    let state = run(empty(), fileAdded({
      key: K,
      file: {
        id: 'f',
        from: MessageAuthor.Me,
        name: 'a.txt',
        mime: 'text/plain',
        size: 10,
        url: null,
        status: FileStatus.Failed,
        transferred: 0,
        at: NOW,
      },
    }), peerText('p.x', NOW + 1));

    vi.setSystemTime(NOW + 5000);
    state = run(state, messageMovedToEnd({ key: K, id: 'f' }));
    expect(messages(state).map(message => message.id)).toEqual(['p.x', 'f']);
    expect(byId(state, 'f')).toMatchObject({ at: NOW + 5000 });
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
  it('theirs leaves a marker, with no end of its own, until a connection has gone through', () => {
    const year = 365 * 24 * 3600_000;
    let state = run(empty(), peerText('p.x', NOW - 1000), messageDeleted({ key: K, id: 'p.x' }));

    expect(byId(state, 'p.x')).toEqual({
      kind: MessageKind.Deleted,
      id: 'p.x',
      from: MessageAuthor.Peer,
      at: NOW - 1000,
    });
    expect(chatOf(state, K).waiting).toEqual(['p.x']);

    state = run(state, messagesExpired(NOW + year));
    expect(byId(state, 'p.x')).toBeDefined();

    state = run(state, markersPassed({ key: K, ids: ['p.x'] }));
    expect(messages(state)).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('markersPassed takes only their markers', () => {
    const state = run(
      empty(),
      messageQueued({ key: K, id: 'a', text: 'hi' }),
      peerText('p.y', NOW + 1),
      markersPassed({ key: K, ids: ['a', 'p.y', 'nope'] }),
    );

    expect(messages(state).map(message => message.id)).toEqual(['a', 'p.y']);
  });

  it('ours goes at once', () => {
    const state = run(empty(), messageQueued({ key: K, id: 'a', text: 'hi' }), messageDeleted({ key: K, id: 'a' }));

    expect(messages(state)).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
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

  it('ours deleted for everyone leaves a marker until they confirm it, however long that takes', () => {
    const year = 365 * 24 * 3600_000;
    let state = run(
      empty(),
      messageQueued({ key: K, id: 'a', text: 'hi' }),
      messageDelivered({ key: K, id: 'a' }),
      messageDeleted({ key: K, id: 'a', everyone: true }),
    );

    expect(byId(state, 'a'))
      .toEqual({ kind: MessageKind.Deleted, id: 'a', from: MessageAuthor.Me, at: NOW, tell: true });
    expect(chatOf(state, K).waiting).toEqual(['a']);

    state = run(state, messagesExpired(NOW + year), markersPassed({ key: K, ids: ['a'] }));
    expect(byId(state, 'a')).toMatchObject({ tell: true });

    // A late confirmation of the message itself, or of a stop, isn't the one.
    state = run(state, messageDelivered({ key: K, id: 'a' }), stopDelivered('a'));
    expect(byId(state, 'a')).toMatchObject({ tell: true });

    state = run(state, deleteDelivered('a'));
    expect(messages(state)).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('ours deleted for everyone: its replies become normal messages, and a live one keeps no stop', () => {
    let state = run(
      empty(),
      messageQueued({ key: K, id: 'q', text: 'question' }),
      peerText('p.r', NOW, 'q'),
      messageDeleted({ key: K, id: 'q', everyone: true }),
    );

    expect(byId(state, 'p.r')).not.toHaveProperty('replyTo');

    state = run(state, locationAdded({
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
        stopUntil: NOW + 60_000,
      },
    }), messageDeleted({ key: K, id: 'l', everyone: true }));
    expect(byId(state, 'l'))
      .toEqual({ kind: MessageKind.Deleted, id: 'l', from: MessageAuthor.Me, at: NOW, tell: true });
  });

  it('a confirmation of a delete for everyone leaves the usual marker of theirs', () => {
    const marker = { kind: MessageKind.Deleted, id: 'p.x', from: MessageAuthor.Peer, at: NOW };
    const before = run(empty(), peerText('p.x'), messageDeleted({ key: K, id: 'p.x', everyone: true }));

    expect(byId(before, 'p.x')).toEqual({ ...marker, tell: true });
    // One of ours with the same id isn't it.
    expect(run(before, deleteDelivered('x'))).toBe(before);
    expect(byId(run(before, deleteDelivered('p.x')), 'p.x')).toEqual(marker);
  });

  it('a reply to a message that isn\'t there comes as a normal one', () => {
    const state = run(empty(), peerText('p.r', NOW, 'gone'));

    expect(byId(state, 'p.r')).not.toHaveProperty('replyTo');
  });
});

describe('unread', () => {
  it('starts at their first unseen message and moves on when it is deleted', () => {
    let state = run(empty(), peerText('p.0', NOW), peerText('p.1', NOW + 1), unreadArrived({ key: K, id: 'p.1' }));

    expect(chatOf(state, K).unread).toEqual({ from: 'p.1' });

    // Later ones join after it: the first unseen one stays.
    state = run(state, peerText('p.2', NOW + 2), unreadArrived({ key: K, id: 'p.2' }));
    expect(chatOf(state, K).unread).toEqual({ from: 'p.1' });

    state = run(state, messageDeleted({ key: K, id: 'p.1' }));
    expect(chatOf(state, K).unread).toEqual({ from: 'p.2' });

    state = run(state, messageDeleted({ key: K, id: 'p.2' }));
    expect(chatOf(state, K).unread).toEqual({});
  });

  it('opening the chat takes the dot away, not the count; marking it read takes both', () => {
    let state = run(empty(), peerText('p.1'), unreadArrived({ key: K, id: 'p.1' }), markedUnread(K));

    state = run(state, chatOpened(K));
    expect(chatOf(state, K).unread).toEqual({ from: 'p.1' });

    state = run(state, markedUnread(K), chatsRead({ keys: [K], tell: true }));
    expect(chatOf(state, K).unread).toEqual({});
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

    expect(chatOf(state, K).waiting).toEqual(['f']);

    state = run(state, fileProgress({ key: K, id: 'f', transferred: 5 }), fileWaiting({ key: K, id: 'f' }));
    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Waiting, transferred: 0, tried: true });

    state = run(state, fileCompleted({ key: K, id: 'f', url: 'blob:x' }));
    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Done, transferred: 10, url: 'blob:x' });
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('one still waiting stays waiting, however long', () => {
    const state = run(empty(), file(FileStatus.Waiting), messagesExpired(NOW + 365 * 24 * 3600_000));

    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Waiting });
    expect(chatOf(state, K).waiting).toEqual(['f']);
  });

  const offer = { t: ControlType.FileOffer as const, id: 'f', name: 'a.txt', size: 10, mime: 'text/plain' };
  const stop = { t: ControlType.FileStop as const, id: 'f' };

  const failed = () => run(empty(), file(FileStatus.Transferring), fileFailed({ key: K, id: 'f' }));

  it('ours that failed waits until they confirm that it is taken back', () => {
    let state = failed();

    expect(byId(state, 'f')).toMatchObject({ status: FileStatus.Failed, withdraw: true });
    expect(chatOf(state, K).waiting).toEqual(['f']);

    state = run(state, changesDelivered({ key: K, signals: [stop] }));
    expect(byId(state, 'f')).not.toHaveProperty('withdraw');
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('failed again meanwhile: a confirmation of the try before doesn\'t count for it', () => {
    const state = run(failed(), changesDelivered({ key: K, signals: [stop, offer] }));

    expect(byId(state, 'f')).toMatchObject({ withdraw: true });
    expect(chatOf(state, K).waiting).toEqual(['f']);
  });

  it('ours deleted half-sent leaves a marker until they confirm it; one never offered or there leaves none', () => {
    const removed = messageDeleted({ key: K, id: 'f' });
    let state = run(empty(), file(FileStatus.Transferring), removed);

    expect(byId(state, 'f')).toMatchObject({ kind: MessageKind.Deleted, withdraw: true });
    state = run(state, changesDelivered({ key: K, signals: [stop] }));
    expect(messages(state)).toEqual([]);

    expect(messages(run(empty(), file(FileStatus.Waiting), removed))).toEqual([]);
    expect(messages(run(empty(), file(FileStatus.Done), removed))).toEqual([]);
  });

  it('theirs that failed has nothing to take back', () => {
    const theirs = { ...file(FileStatus.Transferring).payload.file, id: 'p.f', from: MessageAuthor.Peer };
    const state = run(empty(), fileAdded({ key: K, file: theirs }), fileFailed({ key: K, id: 'p.f' }));

    expect(byId(state, 'p.f')).not.toHaveProperty('withdraw');
    expect(chatOf(state, K).waiting).toEqual([]);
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

    expect(chatOf(state, K).waiting).toEqual(['l']);

    state = run(state, locationChanged({
      key: K,
      id: 'l',
      change: { liveUntil: NOW, updatedAt: NOW, stopUntil: NOW + 60_000 },
    }));
    expect(chatOf(state, K).waiting).toEqual(['l']);

    state = run(state, stopDelivered('l'));
    expect(byId(state, 'l')).not.toHaveProperty('stopUntil');
    expect(chatOf(state, K).waiting).toEqual([]);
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

    state = run(state, stopDelivered('l'));
    expect(messages(state)).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('one never confirmed keeps waiting after it ended, to be sent as ended', () => {
    const state = run(empty(), ours, messagesExpired(NOW + 3600_000));

    expect(byId(state, 'l')).toMatchObject({ pending: true, liveUntil: NOW + 60_000 });
    expect(chatOf(state, K).waiting).toEqual(['l']);
  });

  it('a deleted one whose stop was never confirmed goes when the other side would end it anyway', () => {
    let state = run(empty(), ours, messageDelivered({ key: K, id: 'l' }), locationChanged({
      key: K,
      id: 'l',
      change: { liveUntil: NOW, updatedAt: NOW, stopUntil: NOW + 60_000 },
    }), messageDeleted({ key: K, id: 'l' }));

    state = run(state, messagesExpired(NOW + 59_999));
    expect(byId(state, 'l')).toMatchObject({ kind: MessageKind.Deleted });

    state = run(state, messagesExpired(NOW + 60_000));
    expect(messages(state)).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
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

    expect(chatOf(state, K).waiting).toEqual(['p.l']);

    state = run(state, messagesExpired(NOW + 1000));
    expect(chatOf(state, K).waiting).toEqual([]);
  });
});

describe('whole chats', () => {
  it('Delete chat keeps what they must still hear of ours: a file taken back, a live location\'s stop', () => {
    const state = run(
      empty(),
      fileAdded({ key: K, file: {
        id: 'f',
        from: MessageAuthor.Me,
        name: 'a.txt',
        size: 10,
        mime: '',
        url: null,
        transferred: 5,
        status: FileStatus.Transferring,
        at: NOW,
      } }),
      locationAdded({ key: K, message: {
        kind: MessageKind.Location,
        id: 'l',
        from: MessageAuthor.Me,
        lat: 1,
        lng: 2,
        at: NOW,
        liveUntil: NOW + 1000,
      } }),
      messageQueued({ key: K, id: 'a', text: 'hi' }),
      conversationEmptied(K),
    );

    expect(messages(state)).toEqual([
      { kind: MessageKind.Deleted, id: 'f', from: MessageAuthor.Me, at: NOW, withdraw: true },
      {
        kind: MessageKind.Deleted,
        id: 'l',
        from: MessageAuthor.Me,
        at: NOW,
        until: NOW + 1000,
        stop: { lat: 1, lng: 2 },
      },
    ]);
    expect(chatOf(state, K).waiting).toEqual(['f', 'l']);
  });

  it('Delete chat keeps our deletes for everyone not confirmed yet, and no text', () => {
    let state = run(
      empty(),
      messageQueued({ key: K, id: 'a', text: 'hi' }),
      messageQueued({ key: K, id: 'b', text: 'there' }),
      peerText('p.x', NOW + 1),
      messageDeleted({ key: K, id: 'a', everyone: true }),
      messageDeleted({ key: K, id: 'p.x' }),
      conversationEmptied(K),
    );

    expect(messages(state).map(message => message.id)).toEqual(['a']);
    expect(chatOf(state, K).waiting).toEqual(['a']);

    state = run(state, deleteDelivered('a'), conversationEmptied(K));
    expect(chatOf(state, K).messages).toEqual([]);
    expect(chatOf(state, K).waiting).toEqual([]);
  });

  it('are loaded and cleared', () => {
    const loaded: Message[] = [{ kind: MessageKind.Text, id: 'a', from: MessageAuthor.Me, text: 'x', at: NOW }];
    let state = run(empty(), historyLoaded({
      [K]: {
        messages: loaded,
        unread: { dot: true },
        waiting: ['a'],
        gaps: ['a'],
        pins: { mine: ['a'] },
        telling: ['p.x'],
      },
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
    expect(chatOf(state, K).gaps).toEqual(['a']);
    expect(chatOf(run(state, messagesLoaded({ key: K, messages: [text('a'), text('b')], gaps: [] })), K).gaps)
      .toEqual([]);
  });

  it('puts a new message at the end, after the stretches with gaps', () => {
    let state = run(empty(), messagesLoaded({ key: K, messages: [text('a', NOW - 100), text('b', NOW)], gaps: ['a'] }));

    state = run(state, peerText('w', NOW - 500));
    expect(messages(state).map(message => message.id)).toEqual(['a', 'b', 'w']);
    expect(chatOf(state, K).gaps).toEqual(['a']);
  });

  it('moves the gap to the next message when one with a gap before it goes', () => {
    let state = run(
      empty(),
      messagesLoaded({ key: K, messages: [text('x'), text('p.a'), text('b')], gaps: ['x', 'p.a'] }),
    );

    state = run(state, messageDeleted({ key: K, id: 'p.a' }));
    // Theirs leaves a marker in its place: the gap stays with it.
    expect(chatOf(state, K).gaps).toEqual(['x', 'p.a']);

    state = run(state, markersPassed({ key: K, ids: ['p.a'] }));
    expect(messages(state).map(message => message.id)).toEqual(['x', 'b']);
    expect(chatOf(state, K).gaps).toEqual(['x', 'b']);
  });

  it('forgets the gaps with the chat', () => {
    const state = run(empty(), messagesLoaded({ key: K, messages: [text('a')], gaps: ['a'] }), conversationCleared(K));

    expect(chatOf(state, K).gaps).toEqual([]);
  });
});

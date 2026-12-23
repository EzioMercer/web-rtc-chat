import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validMessages } from '../../src/core/backup/validMessages.ts';
import { canReact } from '../../src/core/chat/canReact.ts';
import { messageById } from '../../src/core/chat/messageById.ts';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import { type ChatState, FileStatus, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { isEmoji } from '../../src/core/emoji/isEmoji.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { AckOf, ControlType } from '../../src/core/webrtc/types.ts';
import {
  addNotice,
  chatReducer,
  messageDeleted,
  messageDelivered,
  messageQueued,
  messageReacted,
  messagesSent,
  peerReacted,
  peerTextReceived,
  reactionDelivered,
} from '../../src/store/chat/chatSlice.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';

// The world's time is known in these tests (see the time tests for times stamped while it isn't).
vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const parse = (value: unknown) => parseControl(JSON.stringify(value));

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, seen: {} });

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const find = (state: ChatState, id: string) => messageById(state.conversations[K], id);

const reactionsOf = (state: ChatState, id: string) => {
  const message = find(state, id);

  return message && message.kind !== MessageKind.Deleted ? message.reactions : undefined;
};

// Ours confirmed (a, ✓✓), theirs (p.b) and ours still on its way (c, ✓).
const chat = () => run(
  empty(),
  messageQueued({ key: K, id: 'a', text: 'ours' }),
  messageDelivered({ key: K, id: 'a' }),
  peerTextReceived({ key: K, id: 'p.b', text: 'theirs' }),
  messageQueued({ key: K, id: 'c', text: 'going' }),
  messagesSent({ key: K, ids: ['c'] }),
);

describe('isEmoji', () => {
  it('takes exactly one emoji, joined ones and flags too', () => {
    expect(['👍', '❤️', '👍🏽', '🇦🇿', '👨‍👩‍👧'].every(isEmoji)).toBe(true);
    expect(['', '❤', '👍👍', 'a', ' 👍', 5, null].some(isEmoji)).toBe(false);
  });
});

describe('canReact', () => {
  it('only what the other side surely has', () => {
    const state = chat();

    expect(canReact(find(state, 'a')!)).toBe(true);
    expect(canReact(find(state, 'p.b')!)).toBe(true);
    expect(canReact(find(state, 'c')!)).toBe(false);
  });

  it('not the app\'s notes, markers or a file of ours still going', () => {
    const notice = run(empty(), addNotice({ key: K, notice: { key: 'notice.notLoaded' } }));
    const file: Message = {
      kind: MessageKind.File,
      id: 'f',
      from: MessageAuthor.Me,
      name: 'a.txt',
      size: 1,
      mime: 'text/plain',
      url: null,
      transferred: 0,
      status: FileStatus.Transferring,
      at: NOW,
    };

    expect(canReact(notice.conversations[K][0])).toBe(false);
    expect(canReact({ kind: MessageKind.Deleted, id: 'p.x', from: MessageAuthor.Peer, at: NOW })).toBe(false);
    expect(canReact(file)).toBe(false);
    expect(canReact({ ...file, status: FileStatus.Done })).toBe(true);
  });
});

describe('parseControl: reactions', () => {
  it('one emoji or none, on either side\'s message', () => {
    expect(parse({ t: ControlType.React, id: 'p.b', e: '👍' })).toEqual({ t: ControlType.React, id: 'p.b', e: '👍' });
    expect(parse({ t: ControlType.React, id: 'a', e: '' })).toEqual({ t: ControlType.React, id: 'a', e: '' });
  });

  it('drops anything else whole, extra fields left out', () => {
    expect(parse({ t: ControlType.React, id: 'a', e: '👍', x: 1 })).toEqual({ t: ControlType.React, id: 'a', e: '👍' });
    expect(parse({ t: ControlType.React, id: 'a', e: '👍👍' })).toBeNull();
    expect(parse({ t: ControlType.React, id: 'a', e: 'hi' })).toBeNull();
    expect(parse({ t: ControlType.React, id: 'a', e: '<img>' })).toBeNull();
    expect(parse({ t: ControlType.React, id: 'a' })).toBeNull();
    expect(parse({ t: ControlType.React, id: 'q.a', e: '👍' })).toBeNull();
    expect(parse({ t: ControlType.React, id: 'x'.repeat(65), e: '👍' })).toBeNull();
    expect(parse({ t: ControlType.React, e: '👍' })).toBeNull();
  });

  it('its confirmation names the message and the reaction', () => {
    expect(parse({ t: ControlType.Ack, id: 'p.a', of: AckOf.React, e: '❤️' }))
      .toEqual({ t: ControlType.Ack, id: 'p.a', of: AckOf.React, e: '❤️' });
    expect(parse({ t: ControlType.Ack, id: 'b', of: AckOf.React, e: '' }))
      .toEqual({ t: ControlType.Ack, id: 'b', of: AckOf.React, e: '' });
    expect(parse({ t: ControlType.Ack, id: 'b', of: AckOf.React })).toBeNull();
    expect(parse({ t: ControlType.Ack, id: 'b', of: AckOf.React, e: 'x' })).toBeNull();
  });
});

describe('reactions in the chat', () => {
  it('ours waits to be sent until confirmed', () => {
    const state = run(chat(), messageReacted({ key: K, id: 'p.b', emoji: '👍' }));

    expect(reactionsOf(state, 'p.b')).toEqual({ mine: '👍', telling: true });
    expect(state.waiting[K]).toContain('p.b');

    const confirmed = run(state, reactionDelivered({ key: K, id: 'p.b', emoji: '👍' }));

    expect(reactionsOf(confirmed, 'p.b')).toEqual({ mine: '👍' });
    expect(confirmed.waiting[K]).not.toContain('p.b');
  });

  it('a confirmation of an older one leaves the newer one waiting', () => {
    const state = run(
      chat(),
      messageReacted({ key: K, id: 'a', emoji: '👍' }),
      messageReacted({ key: K, id: 'a', emoji: '❤️' }),
      reactionDelivered({ key: K, id: 'a', emoji: '👍' }),
    );

    expect(reactionsOf(state, 'a')).toEqual({ mine: '❤️', telling: true });
    expect(state.waiting[K]).toContain('a');
  });

  it('taken away: nothing left once confirmed', () => {
    const state = run(
      chat(),
      messageReacted({ key: K, id: 'a', emoji: '👍' }),
      reactionDelivered({ key: K, id: 'a', emoji: '👍' }),
      messageReacted({ key: K, id: 'a', emoji: '' }),
    );

    expect(reactionsOf(state, 'a')).toEqual({ telling: true });

    const confirmed = run(state, reactionDelivered({ key: K, id: 'a', emoji: '' }));

    expect(reactionsOf(confirmed, 'a')).toBeUndefined();
    expect(confirmed.waiting[K] ?? []).not.toContain('a');
  });

  it('choosing what is already there changes nothing', () => {
    const state = run(
      chat(),
      messageReacted({ key: K, id: 'a', emoji: '👍' }),
      reactionDelivered({ key: K, id: 'a', emoji: '👍' }),
    );

    expect(run(state, messageReacted({ key: K, id: 'a', emoji: '👍' }))).toBe(state);
    expect(run(chat(), messageReacted({ key: K, id: 'a', emoji: '' }))).toEqual(chat());
  });

  it('theirs changes only theirs and waits for nothing', () => {
    const state = run(
      chat(),
      messageReacted({ key: K, id: 'a', emoji: '👍' }),
      peerReacted({ key: K, id: 'a', emoji: '😂' }),
    );

    expect(reactionsOf(state, 'a')).toEqual({ mine: '👍', theirs: '😂', telling: true });

    const removed = run(
      state,
      reactionDelivered({ key: K, id: 'a', emoji: '👍' }),
      peerReacted({ key: K, id: 'a', emoji: '' }),
    );

    expect(reactionsOf(removed, 'a')).toEqual({ mine: '👍' });
    expect(removed.waiting[K] ?? []).not.toContain('a');
  });

  it('nothing on a message we don\'t have, a marker or a note', () => {
    const notice = run(chat(), addNotice({ key: K, notice: { key: 'notice.notLoaded' } }));
    const noteId = notice.conversations[K].at(-1)!.id;
    const deleted = run(notice, messageDeleted({ key: K, id: 'p.b' }));

    expect(run(deleted, peerReacted({ key: K, id: 'p.zz', emoji: '👍' }))).toBe(deleted);
    expect(run(deleted, peerReacted({ key: K, id: 'p.b', emoji: '👍' }))).toBe(deleted);
    expect(run(deleted, peerReacted({ key: K, id: noteId, emoji: '👍' }))).toBe(deleted);
    expect(run(deleted, messageReacted({ key: K, id: noteId, emoji: '👍' }))).toBe(deleted);
  });

  it('deleting the message takes them, and what waited to go, with it', () => {
    const state = run(
      chat(),
      messageReacted({ key: K, id: 'p.b', emoji: '👍' }),
      peerReacted({ key: K, id: 'p.b', emoji: '❤️' }),
      messageDeleted({ key: K, id: 'p.b' }),
    );

    expect(find(state, 'p.b')).toEqual({ kind: MessageKind.Deleted, id: 'p.b', from: MessageAuthor.Peer, at: NOW });
  });

  it('only ours not confirmed needs care, on either side\'s message', () => {
    const theirs: Message = { kind: MessageKind.Text, id: 'p.x', from: MessageAuthor.Peer, text: 'x', at: NOW };

    expect(needsCare(theirs, NOW)).toBe(false);
    expect(needsCare({ ...theirs, reactions: { mine: '👍', theirs: '❤️' } }, NOW)).toBe(false);
    expect(needsCare({ ...theirs, reactions: { mine: '👍', telling: true } }, NOW)).toBe(true);
    expect(needsCare({ ...theirs, reactions: { telling: true } }, NOW)).toBe(true);
  });
});

describe('reactions in a backup', () => {
  const good: Message = {
    kind: MessageKind.Text,
    id: 'p.x',
    from: MessageAuthor.Peer,
    text: 'x',
    at: NOW,
    reactions: { mine: '👍', theirs: '👨‍👩‍👧', telling: true },
  };

  it('kept when each is one emoji', () => {
    expect(validMessages([good])).toEqual([good]);
    expect(validMessages([{ ...good, reactions: {} }])).toEqual([{ ...good, reactions: {} }]);
  });

  it('the message dropped otherwise', () => {
    expect(validMessages([{ ...good, reactions: { mine: 'hi' } }])).toEqual([]);
    expect(validMessages([{ ...good, reactions: { theirs: '👍👍' } }])).toEqual([]);
    expect(validMessages([{ ...good, reactions: { telling: 1 } }])).toEqual([]);
    expect(validMessages([{ ...good, reactions: null }])).toEqual([]);
    expect(validMessages([{ ...good, reactions: '👍' }])).toEqual([]);
  });
});

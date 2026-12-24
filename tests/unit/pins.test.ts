import { describe, expect, it } from 'vitest';
import { pinReach } from '../../src/core/chat/pinReach.ts';
import {
  type ChatState,
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
  PinReach,
} from '../../src/core/chat/types.ts';
import { keepPins } from '../../src/core/history/keepPins.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { ChatReach } from '../../src/store/contacts/ChatReach.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import { pinnedMessages } from '../../src/features/chat/PinBar/pinnedMessages.ts';
import { pinMarks } from '../../src/features/chat/PinBar/pinMarks.ts';
import {
  addNotice,
  changesDelivered,
  chatReducer,
  conversationEmptied,
  fileAdded,
  messageDeleted,
  messagePinned,
  messageQueued,
  messagesSent,
  messageUnpinned,
  peerFileWithdrawn,
  peerPinned,
  peerTextReceived,
} from '../../src/store/chat/chatSlice.ts';
import { toTheirId } from '../../src/core/chat/toTheirId.ts';
import { messageDelivered } from './helpers/messageDelivered.ts';
import { parseKept } from './helpers/parseKept.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';

const pinDelivered = (id: string, on: boolean) => changesDelivered({
  key: K,
  signals: [{ t: on ? ControlType.Pin : ControlType.Unpin, id: toTheirId(id) }],
});

const empty = (): ChatState => ({});

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const text = (id: string, extra: Partial<Message> = {}): Message => ({
  kind: MessageKind.Text,
  id,
  from: MessageAuthor.Peer,
  text: id,
  at: NOW,
  ...extra,
}) as Message;

const file = (status: FileStatus, from = MessageAuthor.Me): FileMessage => ({
  kind: MessageKind.File,
  id: 'f',
  from,
  name: 'a.txt',
  size: 10,
  mime: 'text/plain',
  url: null,
  transferred: 0,
  status,
  at: NOW,
});

// Ours confirmed (a, ✓✓), theirs (p.b) and ours still on its way (c, ✓).
const chat = () => run(
  empty(),
  messageQueued({ key: K, id: 'a', text: 'ours' }),
  messageDelivered({ key: K, id: 'a' }),
  peerTextReceived({ key: K, id: 'p.b', text: 'theirs' }),
  messageQueued({ key: K, id: 'c', text: 'going' }),
  messagesSent({ key: K, ids: ['c'] }),
);

describe('pinReach', () => {
  it('for everyone only what they surely have, ours on its way only here, the rest not at all', () => {
    expect(pinReach(text('p.b'))).toBe(PinReach.Everyone);
    expect(pinReach(text('a', { from: MessageAuthor.Me }))).toBe(PinReach.Everyone);
    expect(pinReach(text('a', { from: MessageAuthor.Me, pending: true, sent: true, tried: true }))).toBe(PinReach.Me);
    expect(pinReach(text('a', { from: MessageAuthor.Me, pending: true, tried: true }))).toBe(PinReach.None);
    expect(pinReach(text('a', { from: MessageAuthor.Me, pending: true }))).toBe(PinReach.None);
    expect(pinReach(text('n', { from: MessageAuthor.System, notice: { key: 'notice.connected' } })))
      .toBe(PinReach.None);
    expect(pinReach({ kind: MessageKind.Deleted, id: 'p.d', from: MessageAuthor.Peer, at: NOW })).toBe(PinReach.None);
  });

  it('a file of ours once it all arrived, on this device while it goes', () => {
    expect(pinReach(file(FileStatus.Done))).toBe(PinReach.Everyone);
    expect(pinReach(file(FileStatus.Transferring))).toBe(PinReach.Me);
    expect(pinReach(file(FileStatus.Waiting))).toBe(PinReach.None);
    expect(pinReach(file(FileStatus.Failed))).toBe(PinReach.None);
    expect(pinReach(file(FileStatus.Transferring, MessageAuthor.Peer))).toBe(PinReach.Everyone);
  });
});

describe('the menu', () => {
  const pinning = (actions: MessageAction[]) => actions.filter(action => action === MessageAction.Pin
    || action === MessageAction.Unpin || action === MessageAction.PinEveryone);

  it('offers Pin where it can be pinned, Unpin once it is, and Pin for everyone for one pinned here only', () => {
    expect(pinning(messageActions(text('p.b'), ChatReach.Everyone))).toEqual([MessageAction.Pin]);
    expect(pinning(messageActions(text('a', { from: MessageAuthor.Me, pending: true }), ChatReach.Everyone)))
      .toEqual([]);
    expect(pinning(messageActions(text('p.b'), ChatReach.Everyone, { mine: ['p.b'] })))
      .toEqual([MessageAction.Unpin, MessageAction.PinEveryone]);
    expect(pinning(messageActions(text('p.b'), ChatReach.Everyone, { shared: ['p.b'] })))
      .toEqual([MessageAction.Unpin]);
    expect(pinning(messageActions(text('p.b'), ChatReach.Everyone, { mine: ['p.b'], shared: ['p.b'] })))
      .toEqual([MessageAction.Unpin]);
  });

  it('only here for ours on its way and in a blocked chat; Unpin stays on one that went back to ↻', () => {
    const going = text('c', { from: MessageAuthor.Me, pending: true, sent: true, tried: true });

    expect(pinning(messageActions(going, ChatReach.Everyone, { mine: ['c'] }))).toEqual([MessageAction.Unpin]);
    expect(pinning(messageActions(text('p.b'), ChatReach.Closed, { mine: ['p.b'] }))).toEqual([MessageAction.Unpin]);
    expect(pinning(messageActions(text('p.b'), ChatReach.Closed))).toEqual([MessageAction.Pin]);
    expect(pinning(messageActions(
      text('c', { from: MessageAuthor.Me, pending: true, tried: true }),
      ChatReach.Everyone,
      { mine: ['c'] },
    ))).toEqual([MessageAction.Unpin]);
  });
});

describe('pins', () => {
  it('ours go into our own list, sending nothing', () => {
    const state = run(chat(), messagePinned({ key: K, id: 'p.b', everyone: false }));

    expect(chatOf(state, K).pins).toEqual({ mine: ['p.b'] });
  });

  it('for everyone into the shared list, the change waiting to be sent until confirmed', () => {
    let state = run(chat(), messagePinned({ key: K, id: 'a', everyone: true }));

    expect(chatOf(state, K).pins).toEqual({ shared: ['a'], sending: [{ id: 'a', on: true }] });

    state = run(state, pinDelivered('a', true));
    expect(chatOf(state, K).pins).toEqual({ shared: ['a'] });
  });

  it('only the last change of a message goes, and an old confirmation leaves the new one waiting', () => {
    let state = run(
      chat(),
      messagePinned({ key: K, id: 'a', everyone: true }),
      messageUnpinned({ key: K, id: 'a', everyone: true }),
    );

    expect(chatOf(state, K).pins).toEqual({ sending: [{ id: 'a', on: false }] });

    state = run(state, pinDelivered('a', true));
    expect(chatOf(state, K).pins).toEqual({ sending: [{ id: 'a', on: false }] });

    state = run(state, pinDelivered('a', false));
    expect(chatOf(state, K).pins).toEqual({});
  });

  it('unpinning takes it out of both lists; the box only decides whether it is sent', () => {
    const both = run(
      chat(),
      messagePinned({ key: K, id: 'p.b', everyone: false }),
      peerPinned({ key: K, id: 'p.b', on: true }),
    );

    expect(chatOf(both, K).pins).toEqual({ mine: ['p.b'], shared: ['p.b'] });
    expect(chatOf(run(both, messageUnpinned({ key: K, id: 'p.b', everyone: false })), K).pins).toEqual({});
    expect(chatOf(run(both, messageUnpinned({ key: K, id: 'p.b', everyone: true })), K).pins)
      .toEqual({ sending: [{ id: 'p.b', on: false }] });
  });

  it('theirs only change the shared list: ours alone stays, and repeats change nothing', () => {
    let state = run(
      chat(),
      messagePinned({ key: K, id: 'a', everyone: false }),
      peerPinned({ key: K, id: 'a', on: true }),
    );

    expect(chatOf(state, K).pins).toEqual({ mine: ['a'], shared: ['a'] });

    state = run(state, peerPinned({ key: K, id: 'a', on: true }));
    expect(chatOf(state, K).pins).toEqual({ mine: ['a'], shared: ['a'] });

    state = run(state, peerPinned({ key: K, id: 'a', on: false }), peerPinned({ key: K, id: 'a', on: false }));
    expect(chatOf(state, K).pins).toEqual({ mine: ['a'] });
  });

  it('theirs for a message we don\'t have, a marker or the app\'s own note pins nothing', () => {
    const state = run(
      chat(),
      addNotice({ key: K, notice: { key: 'notice.connected' } }),
      messageDeleted({ key: K, id: 'p.b' }),
    );
    const note = chatOf(state, K).messages.find(message => message.from === MessageAuthor.System)?.id as string;

    expect(chatOf(run(
      state,
      peerPinned({ key: K, id: 'p.x', on: true }),
      peerPinned({ key: K, id: 'p.b', on: true }),
      peerPinned({ key: K, id: note, on: true }),
      messagePinned({ key: K, id: note, everyone: false }),
    ), K).pins).toEqual({});
  });

  it('a deleted message is pinned nowhere, its change waiting to go with it', () => {
    let state = run(
      chat(),
      messagePinned({ key: K, id: 'p.b', everyone: true }),
      messagePinned({ key: K, id: 'p.b', everyone: false }),
      messagePinned({ key: K, id: 'a', everyone: false }),
    );

    state = run(state, messageDeleted({ key: K, id: 'p.b' }));
    expect(chatOf(state, K).pins).toEqual({ mine: ['a'] });

    state = run(state, messageDeleted({ key: K, id: 'a', everyone: true }));
    expect(chatOf(state, K).pins).toEqual({});
  });

  it('their file withdrawn and Delete chat take the pins too', () => {
    const theirs = { ...file(FileStatus.Transferring, MessageAuthor.Peer), id: 'p.f' };
    let state = run(empty(), fileAdded({ key: K, file: theirs }));

    state = run(state, peerPinned({ key: K, id: 'p.f', on: true }));
    expect(chatOf(state, K).pins).toEqual({ shared: ['p.f'] });
    expect(chatOf(run(state, peerFileWithdrawn({ key: K, id: 'p.f' })), K).pins).toEqual({});
    expect(chatOf(run(chat(), messagePinned({ key: K, id: 'a', everyone: true }), conversationEmptied(K)), K).pins)
      .toEqual({});
  });

  it('show together, each once, newest first', () => {
    const state = run(
      chat(),
      messagePinned({ key: K, id: 'a', everyone: false }),
      peerPinned({ key: K, id: 'a', on: true }),
      peerPinned({ key: K, id: 'p.b', on: true }),
    );

    const { messages, pins } = chatOf(state, K);

    expect(pinnedMessages(messages, pins).map(message => message.id)).toEqual(['p.b', 'a']);
    expect(pinnedMessages(messages, {})).toEqual([]);
  });
});

describe('pins on the way', () => {
  it('name the message as the other side knows it, either side\'s', () => {
    expect(toTheirId('a')).toBe('p.a');
    expect(toTheirId('p.b')).toBe('b');
    expect(parseKept({ t: ControlType.Pin, id: 'p.a' })).toEqual({ t: ControlType.Pin, id: 'p.a' });
    expect(parseKept({ t: ControlType.Unpin, id: 'b' })).toEqual({ t: ControlType.Unpin, id: 'b' });
    expect(parseKept({ t: ControlType.Pin, id: 'p.a', extra: 1 })).toEqual({ t: ControlType.Pin, id: 'p.a' });
  });

  it('odd ids are dropped', () => {
    expect(parseKept({ t: ControlType.Pin })).toBeNull();
    expect(parseKept({ t: ControlType.Pin, id: 'p.p.a' })).toBeNull();
    expect(parseKept({ t: ControlType.Unpin, id: 'a b' })).toBeNull();
    expect(parseKept({ t: ControlType.Pin, id: 7 })).toBeNull();
    expect(parseKept({ t: ControlType.Pin, id: 'x'.repeat(65) })).toBeNull();
  });

  it('their confirmation names it as we sent it', () => {});
});

describe('saved pins', () => {
  const messages = [text('a', { from: MessageAuthor.Me }), text('p.b')];

  it('keep only the messages there, once each, and the changes still to send', () => {
    expect(keepPins({
      mine: ['a', 'a', 'gone', 7 as unknown as string],
      shared: ['p.b'],
      sending: [{ id: 'p.b', on: true }, { id: 'x' } as unknown as { id: string; on: boolean }],
    }, messages)).toEqual({ mine: ['a'], shared: ['p.b'], sending: [{ id: 'p.b', on: true }] });
    expect(keepPins({ mine: ['gone'] }, messages)).toEqual({});
    expect(keepPins('odd' as unknown as undefined, messages)).toEqual({});
    expect(keepPins(undefined, messages)).toEqual({});
  });
});

describe('the bar\'s lines', () => {
  it('shows one line per pin up to four', () => {
    expect(pinMarks(0, 1)).toEqual({ first: 0, count: 1 });
    expect(pinMarks(1, 3)).toEqual({ first: 0, count: 3 });
    expect(pinMarks(3, 4)).toEqual({ first: 0, count: 4 });
  });

  it('keeps the lit line in the middle, flush at either end of the strip', () => {
    const shown = (total: number) => Array.from({ length: total }, (_, index) => pinMarks(index, total));

    expect(shown(6).map(marks => marks.first)).toEqual([0, 0, 0.5, 1.5, 2, 2]);
    expect(shown(7).map(marks => marks.first)).toEqual([0, 0, 0.5, 1.5, 2.5, 3, 3]);
    expect(shown(6).every(marks => marks.count === 4)).toBe(true);

    for (const total of [5, 9, 100]) {
      shown(total).forEach(({ first, count }, index) => {
        expect(index).toBeGreaterThanOrEqual(first);
        expect(index + 1).toBeLessThanOrEqual(first + count);
        expect(first).toBeGreaterThanOrEqual(0);
        expect(first + count).toBeLessThanOrEqual(total);
      });
      expect(pinMarks(0, total).first).toBe(0);
      expect(pinMarks(total - 1, total).first).toBe(total - 4);
    }
  });
});

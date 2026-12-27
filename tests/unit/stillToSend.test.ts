import { describe, expect, it } from 'vitest';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import { stillToSend } from '../../src/core/chat/stillToSend.ts';
import { type Chat, FileStatus, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { MAX_SEEN_IDS } from '../../src/core/webrtc/config.ts';
import { ControlType, type KeptSignal } from '../../src/core/webrtc/types.ts';
import { changesDelivered, chatReducer, conversationEmptied, markersPassed } from '../../src/store/chat/chatSlice.ts';
import { hasToSend } from '../../src/store/chat/hasToSend.ts';
import { waitingSignals } from '../../src/store/chat/waitingSignals.ts';
import { newChat } from '../../src/core/chat/newChat.ts';

const NOW = 1_000_000;
const EDITS = [{ v: 1, changes: [{ at: 0, cut: 'a', add: 'b' }] }, { v: 2, changes: [{ at: 0, cut: 'b', add: 'c' }] }];
const ours = { id: 'a', from: MessageAuthor.Me, at: 1 };
const text = { ...ours, kind: MessageKind.Text as const, text: 'c' };
const theirs = { ...text, id: 'p.b', from: MessageAuthor.Peer };
const place = { ...ours, kind: MessageKind.Location as const, lat: 1, lng: 2 };
const file = {
  ...ours,
  kind: MessageKind.File as const,
  name: 'a.txt',
  size: 1,
  mime: 'text/plain',
  url: null,
  transferred: 0,
  status: FileStatus.Done,
};
const deleted = { ...ours, kind: MessageKind.Deleted as const };

const typesOf = (message: Message) => stillToSend(message).map(({ t }) => t);

const chatWith = (message: Message): Chat => ({ ...newChat(), messages: [message], waiting: [message.id] });

describe('what a message still has to bring them', () => {
  const WAITS: [string, Message, ControlType[]][] = [
    ['a text', { ...text, pending: true }, [ControlType.Text]],
    ['a text edited since', { ...text, pending: true, edited: 2, edits: EDITS }, [
      ControlType.Text,
      ControlType.Edit,
      ControlType.Edit,
    ]],
    ['only edits', { ...text, edited: 2, edits: EDITS }, [ControlType.Edit, ControlType.Edit]],
    ['a file', { ...file, status: FileStatus.Waiting }, [ControlType.FileOffer]],
    ['a file whose smaller copy is being made', { ...file, status: FileStatus.Waiting, making: 0 }, [
      ControlType.FileOffer,
    ]],
    ['a file on its way', { ...file, status: FileStatus.Transferring }, [ControlType.FileOffer]],
    ['a caption edited', { ...file, caption: 'c', edited: 2, edits: EDITS }, [ControlType.Edit, ControlType.Edit]],
    ['a file taken back', { ...file, status: FileStatus.Failed, withdraw: true }, [ControlType.FileStop]],
    ['a file taken back, sent again', { ...file, status: FileStatus.Waiting, withdraw: true }, [
      ControlType.FileStop,
      ControlType.FileOffer,
    ]],
    ['a half-sent file deleted', { ...deleted, withdraw: true }, [ControlType.FileStop]],
    ['a place', { ...place, pending: true }, [ControlType.Location]],
    ['a live location\'s stop', { ...place, liveUntil: NOW - 1, stopUntil: NOW + 1 }, [ControlType.LocationStop]],
    ['the stop of one deleted', { ...deleted, until: NOW + 1, stop: { lat: 1, lng: 2 } }, [ControlType.LocationStop]],
    ['a delete for everyone', { ...deleted, tell: true }, [ControlType.Delete]],
    ['theirs deleted for everyone', { ...deleted, id: 'p.a', from: MessageAuthor.Peer, tell: true }, [
      ControlType.Delete,
    ]],
    ['our reaction to theirs', { ...theirs, reactions: { mine: '👍', telling: true } }, [ControlType.React]],
    ['our reaction taken away', { ...text, reactions: { theirs: '👍', telling: true } }, [ControlType.React]],
  ];

  it.each(WAITS)('%s: it goes, so it is on the waiting list and we connect for it', (_name, message, types) => {
    expect(typesOf(message)).toEqual(types);
    expect(needsCare(message, NOW)).toBe(true);
    expect(hasToSend(chatWith(message))).toBe(true);
  });

  const NOTHING: [string, Message, boolean][] = [
    ['a text that arrived', text, false],
    ['theirs', theirs, false],
    ['theirs coming', { ...file, id: 'p.a', from: MessageAuthor.Peer, status: FileStatus.Transferring }, false],
    ['a file that failed', { ...file, status: FileStatus.Failed }, false],
    ['their reaction', { ...text, reactions: { theirs: '👍' } }, false],
    // Looked after here, but nothing of it goes.
    ['a live location running', { ...place, liveUntil: NOW + 1 }, true],
    ['the marker of theirs', { ...deleted, id: 'p.a', from: MessageAuthor.Peer }, true],
    ['one whose time isn\'t known', { ...text, unsure: { page: 'x', tick: 1, low: 0 } } as Message, true],
  ];

  it.each(NOTHING)('%s: nothing, so nobody connects for it', (_name, message, cared) => {
    expect(typesOf(message)).toEqual([]);
    expect(needsCare(message, NOW)).toBe(cared);
    expect(hasToSend(chatWith(message))).toBe(false);
  });
});

// One chat with a change of each kind waiting in it, and nothing else. A new kind has to be added here, or this file
// doesn't pass the type check.
const WAITING: Record<Exclude<KeptSignal['t'], ControlType.ChatDelete>, Chat> = {
  [ControlType.Text]: chatWith({ ...text, pending: true, sent: true, tried: true }),
  [ControlType.Location]: chatWith({ ...place, pending: true }),
  [ControlType.LocationStop]: chatWith({ ...place, liveUntil: NOW - 1, stopUntil: NOW + 1 }),
  // A file is confirmed on its own, once its bytes are saved there (see receiveFile): its offer never is.
  [ControlType.FileOffer]: chatWith({ ...file, status: FileStatus.Waiting }),
  [ControlType.FileStop]: chatWith({ ...file, status: FileStatus.Failed, withdraw: true }),
  [ControlType.Delete]: chatWith({ ...deleted, tell: true }),
  [ControlType.Edit]: chatWith({ ...text, edited: 2, edits: EDITS }),
  [ControlType.React]: chatWith({ ...theirs, reactions: { mine: '👍', telling: true } }),
  [ControlType.Pin]: { ...newChat(), messages: [text], pins: { shared: ['a'], sending: [{ id: 'a', on: true }] } },
  [ControlType.Unpin]: { ...newChat(), messages: [text], pins: { sending: [{ id: 'a', on: false }] } },
  [ControlType.Seen]: { ...newChat(), messages: [theirs], telling: [theirs.id] },
};

describe('theirs deleted for everyone', () => {
  const chat = chatWith({ ...deleted, id: 'p.b', from: MessageAuthor.Peer, tell: true });
  const marker = { ...deleted, id: 'p.b', from: MessageAuthor.Peer };

  it('goes by the id they know it by, and ours by the one it has there', () => {
    expect(waitingSignals(chat)).toEqual([{ t: ControlType.Delete, id: 'b' }]);
    expect(waitingSignals(WAITING[ControlType.Delete])).toEqual([{ t: ControlType.Delete, id: 'p.a' }]);
  });

  it('leaves the usual marker once confirmed, which goes only then', () => {
    const early = chatReducer({ key: chat }, markersPassed({ key: 'key', ids: ['p.b'] }));

    expect(early.key.messages).toEqual(chat.messages);

    const told = chatReducer(early, changesDelivered({ key: 'key', signals: waitingSignals(chat) }));

    expect(told.key.messages).toEqual([marker]);
    expect(told.key.waiting).toEqual(['p.b']);
    expect(chatReducer(told, markersPassed({ key: 'key', ids: ['p.b'] })).key.messages).toEqual([]);
  });

  it('still goes after Delete chat, which takes a marker with nothing to tell', () => {
    expect(chatReducer({ key: chat }, conversationEmptied('key')).key.messages).toEqual(chat.messages);
    expect(chatReducer({ key: chatWith(marker) }, conversationEmptied('key')).key).toBeUndefined();
  });
});

describe('what a chat still has to bring them', () => {
  const KINDS = Object.entries(WAITING).map(([t, chat]) => (
    { t: Number(t) as KeptSignal['t'], name: ControlType[Number(t)], chat }));

  it.each(KINDS)('$name: it goes, and only what we have read doesn\'t make us connect', ({ t, chat }) => {
    expect(new Set(waitingSignals(chat).map(signal => signal.t))).toEqual(new Set([t]));
    expect(hasToSend(chat)).toBe(t !== ControlType.Seen);
  });

  it.each(KINDS.filter(({ t }) => t !== ControlType.FileOffer))('$name: confirmed, it never goes again', ({ chat }) => {
    const state = chatReducer({ key: chat }, changesDelivered({ key: 'key', signals: waitingSignals(chat) }));

    expect(waitingSignals(state.key)).toEqual([]);
    expect(state.key.waiting).toEqual([]);
  });

  it.each(KINDS)('$name: a confirmation of another change takes nothing off', ({ chat }) => {
    const others = KINDS.map(kind => waitingSignals(kind.chat)).flat()
      .map(signal => (signal.t === ControlType.Seen ? { ...signal, ids: ['other'] } : { ...signal, id: 'other' }));
    const state = chatReducer({ key: chat }, changesDelivered({ key: 'key', signals: others as KeptSignal[] }));

    expect(waitingSignals(state.key)).toEqual(waitingSignals(chat));
  });

  it('messages in the chat\'s order, then pins, then what we have read, in parts they take', () => {
    const chat: Chat = {
      ...newChat(),
      messages: [{ ...text, id: '1', pending: true }, { ...text, id: '2', pending: true, edited: 2, edits: EDITS }],
      waiting: ['2', '1'],
      pins: { sending: [{ id: 'p.b', on: true }] },
      telling: Array.from({ length: MAX_SEEN_IDS + 1 }, (_, i) => `p.${i}`),
    };

    expect(waitingSignals(chat).map(signal => ('id' in signal ? [signal.t, signal.id] : [signal.t, signal.ids.length])))
      .toEqual([
        [ControlType.Text, '1'],
        [ControlType.Text, '2'],
        [ControlType.Edit, '2'],
        [ControlType.Edit, '2'],
        [ControlType.Pin, 'b'],
        [ControlType.Seen, MAX_SEEN_IDS],
        [ControlType.Seen, 1],
      ]);
  });
});

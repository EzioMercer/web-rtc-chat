import { describe, expect, it } from 'vitest';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import { stillToSend } from '../../src/core/chat/stillToSend.ts';
import { type ChatState, FileStatus, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { hasToSend } from '../../src/store/chat/hasToSend.ts';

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

const chatOf = (message: Message): ChatState => ({
  conversations: { key: [message] },
  gaps: {},
  unread: {},
  waiting: { key: needsCare(message, NOW) ? [message.id] : [] },
  pins: {},
  telling: {},
});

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
    ['our reaction to theirs', { ...theirs, reactions: { mine: '👍', telling: true } }, [ControlType.React]],
    ['our reaction taken away', { ...text, reactions: { theirs: '👍', telling: true } }, [ControlType.React]],
  ];

  it.each(WAITS)('%s: it goes, so it is on the waiting list and we connect for it', (_name, message, types) => {
    expect(typesOf(message)).toEqual(types);
    expect(needsCare(message, NOW)).toBe(true);
    expect(hasToSend(chatOf(message), 'key')).toBe(true);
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
    expect(hasToSend(chatOf(message), 'key')).toBe(false);
  });

  it('a change of the shared pins makes us connect, what we have read alone doesn\'t', () => {
    expect(hasToSend({ ...chatOf(text), pins: { key: { sending: [{ id: 'a', on: true }] } } }, 'key')).toBe(true);
    expect(hasToSend({ ...chatOf(theirs), telling: { key: [theirs.id] } }, 'key')).toBe(false);
  });
});

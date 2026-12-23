import { describe, expect, it } from 'vitest';
import { validMessages } from '../../src/core/backup/validMessages.ts';
import { canForward } from '../../src/core/chat/canForward.ts';
import { marksForwarded } from '../../src/core/chat/marksForwarded.ts';
import {
  type ChatState,
  FileError,
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
} from '../../src/core/chat/types.ts';
import { toStored } from '../../src/core/history/toStored.ts';
import { ChatReach } from '../../src/store/contacts/ChatReach.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import { chatReducer, messageQueued, peerTextReceived } from '../../src/store/chat/chatSlice.ts';

const file = (extra: Partial<FileMessage> = {}): FileMessage => ({
  kind: MessageKind.File,
  id: 'f',
  from: MessageAuthor.Peer,
  name: 'photo.jpg',
  size: 10,
  mime: 'image/jpeg',
  url: null,
  transferred: 10,
  status: FileStatus.Done,
  at: 1,
  ...extra,
});

const text = (from: MessageAuthor, extra: Partial<Message> = {}): Message => (
  { kind: MessageKind.Text, id: 't', from, text: 'Hi', at: 1, ...extra } as Message
);

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, telling: {} });

describe('what can be forwarded', () => {
  it('texts, locations and files whose content is on this device', () => {
    expect(canForward(text(MessageAuthor.Peer))).toBe(true);
    expect(canForward(text(MessageAuthor.Me, { pending: true }))).toBe(true);
    expect(canForward(text(MessageAuthor.System, { notice: { key: 'common.text' } }))).toBe(false);
    expect(canForward({ kind: MessageKind.Location, id: 'l', from: MessageAuthor.Peer, lat: 1, lng: 2, at: 1 }))
      .toBe(true);
    expect(canForward({ kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Peer, at: 1 })).toBe(false);
    expect(canForward({ kind: 99, id: 'x', from: MessageAuthor.Peer, at: 1 } as unknown as Message)).toBe(false);
    expect(canForward(file())).toBe(true);
    expect(canForward(file({ status: FileStatus.Transferring }))).toBe(false);
    expect(canForward(file({ status: FileStatus.Failed, error: FileError.Damaged }))).toBe(false);
    expect(canForward(file({ from: MessageAuthor.Me, status: FileStatus.Waiting }))).toBe(true);
    expect(canForward(file({ from: MessageAuthor.Me, status: FileStatus.Failed, error: FileError.TooBigForRelay })))
      .toBe(true);
    expect(canForward(file({ from: MessageAuthor.Me, status: FileStatus.Failed, error: FileError.MissingOnDevice })))
      .toBe(false);
  });

  it('is in the menu, also in a blocked contact\'s chat', () => {
    expect(messageActions(text(MessageAuthor.Peer), ChatReach.Everyone)).toEqual([
      MessageAction.Reply,
      MessageAction.Forward,
      MessageAction.Copy,
      MessageAction.Pin,
      MessageAction.Select,
      MessageAction.Delete,
    ]);
    expect(messageActions(text(MessageAuthor.Peer), ChatReach.Closed)).toContain(MessageAction.Forward);
    expect(messageActions(file({ status: FileStatus.Transferring }), ChatReach.Everyone))
      .not.toContain(MessageAction.Forward);
  });
});

describe('the forwarded mark', () => {
  it('goes on theirs and on what was forwarded already, never on our own words', () => {
    expect(marksForwarded(text(MessageAuthor.Peer))).toBe(true);
    expect(marksForwarded(text(MessageAuthor.Me))).toBe(false);
    expect(marksForwarded(text(MessageAuthor.Me, { forwarded: true }))).toBe(true);
    expect(marksForwarded(file({ from: MessageAuthor.Me, status: FileStatus.Waiting }))).toBe(false);
  });

  it('is kept on the message, ours and theirs, and only when true', () => {
    const state = [
      messageQueued({ key: 'c', id: 'a', text: 'a', forwarded: true }),
      messageQueued({ key: 'c', id: 'b', text: 'b' }),
      peerTextReceived({ key: 'c', id: 'p.c', text: 'c', forwarded: true }),
    ].reduce(chatReducer, empty());
    const [a, b, c] = state.conversations.c ?? [];

    expect(a).toMatchObject({ forwarded: true, pending: true });
    expect(b).not.toHaveProperty('forwarded');
    expect(c).toMatchObject({ forwarded: true, from: MessageAuthor.Peer });
  });

  it('is saved, and a backup with any other value is refused', () => {
    expect(toStored(file({ forwarded: true }))).toMatchObject({ forwarded: true });
    expect(validMessages([text(MessageAuthor.Peer, { forwarded: true })])).toHaveLength(1);
    expect(validMessages([{ ...text(MessageAuthor.Peer), forwarded: 'yes' }])).toHaveLength(0);
  });
});

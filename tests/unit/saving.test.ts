import { describe, expect, it } from 'vitest';
import { type FileMessage, FileStatus, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import { chatInfoData } from '../../src/core/history/chatInfoData.ts';
import { planMessageWrites } from '../../src/core/history/planMessageWrites.ts';
import { sameStored } from '../../src/core/history/sameStored.ts';
import { toStored } from '../../src/core/history/toStored.ts';

const NOW = 1_800_000_000_000;

const text = (id: string, extra: Partial<Message> = {}): Message => ({
  kind: MessageKind.Text,
  id,
  from: MessageAuthor.Peer,
  text: id,
  at: NOW,
  ...extra,
} as Message);

const file: FileMessage = {
  kind: MessageKind.File,
  id: 'f',
  from: MessageAuthor.Peer,
  name: 'a',
  size: 10,
  mime: 'text/plain',
  url: 'blob:x',
  transferred: 3,
  status: FileStatus.Transferring,
  at: NOW,
};

describe('what is saved of a message', () => {
  it('leaves out what only this tab sees', () => {
    expect(toStored(text('a', { sent: true, pending: true }))).not.toHaveProperty('sent');
    expect(toStored(file)).not.toHaveProperty('url');
    expect(toStored(file)).not.toHaveProperty('transferred');
  });

  it('counts a change only this tab sees as no change', () => {
    const a = text('a', { pending: true });

    expect(sameStored(a, { ...a, sent: true } as Message)).toBe(true);
    expect(sameStored(file, { ...file, transferred: 7 })).toBe(true);
    expect(sameStored(file, { ...file, status: FileStatus.Done })).toBe(false);
    expect(sameStored(a, { ...a, text: 'b' } as Message)).toBe(false);
    expect(sameStored(undefined, a)).toBe(false);
  });
});

describe('planMessageWrites', () => {
  it('writes nothing for an unchanged chat, or one where only progress changed', () => {
    const list = [text('a'), file];
    const first = planMessageWrites([], list, new Map());

    expect(first.upserts.map(row => row.id)).toEqual(['a', 'f']);

    const again = planMessageWrites(list, [list[0], { ...file, transferred: 9 }], first.positions);

    expect(again.upserts).toEqual([]);
    expect(again.deletes).toEqual([]);
  });

  it('puts a new message between its neighbours without moving them', () => {
    const a = text('a');
    const c = text('c');
    const first = planMessageWrites([], [a, c], new Map());
    const b = text('b');
    const next = planMessageWrites([a, c], [a, b, c], first.positions);

    expect(next.upserts.map(row => row.id)).toEqual(['b']);

    const [pa, pb, pc] = ['a', 'b', 'c'].map(id => next.positions.get(id) as number);

    expect(pa < pb && pb < pc).toBe(true);
  });

  it('deletes what left, and saves a changed one', () => {
    const a = text('a');
    const b = text('b');
    const first = planMessageWrites([], [a, b], new Map());
    const next = planMessageWrites([a, b], [{ ...a, text: 'new' } as Message], first.positions);

    expect(next.deletes).toEqual(['b']);
    expect(next.upserts.map(row => row.id)).toEqual(['a']);
    expect(JSON.parse(next.upserts[0].data)).toMatchObject({ text: 'new' });
  });

  it('keeps one of two messages with the same id', () => {
    const plan = planMessageWrites([], [text('a'), text('a')], new Map());

    expect(plan.upserts).toHaveLength(1);
  });
});

describe('a chat\'s own record', () => {
  it('is nothing when there is nothing to keep', () => {
    expect(chatInfoData([], undefined)).toBeNull();
  });

  it('holds the waiting list and what is unread', () => {
    expect(JSON.parse(chatInfoData(['a'], { from: 'p.b' }) as string)).toEqual({
      waiting: ['a'],
      unread: { from: 'p.b' },
    });
    expect(JSON.parse(chatInfoData([], { dot: true }) as string)).toEqual({ unread: { dot: true } });
  });
});

describe('needsCare', () => {
  it('only ours not confirmed, our files still to go, live ones and markers', () => {
    expect(needsCare(text('a', { from: MessageAuthor.Me, pending: true }), NOW)).toBe(true);
    expect(needsCare(text('a', { from: MessageAuthor.Me, pending: true, unsent: true }), NOW)).toBe(false);
    expect(needsCare(text('a', { pending: true }), NOW)).toBe(false);
    expect(needsCare({ ...file, from: MessageAuthor.Me, status: FileStatus.Waiting }, NOW)).toBe(true);
    expect(needsCare({ ...file, from: MessageAuthor.Me, status: FileStatus.Done }, NOW)).toBe(false);
    expect(needsCare(file, NOW)).toBe(false);
    expect(needsCare({ kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Peer, at: NOW, until: NOW }, NOW))
      .toBe(true);

    const live = { kind: MessageKind.Location, id: 'l', from: MessageAuthor.Peer, lat: 0, lng: 0, at: NOW } as const;

    expect(needsCare({ ...live, liveUntil: NOW + 1 }, NOW)).toBe(true);
    expect(needsCare({ ...live, liveUntil: NOW }, NOW)).toBe(false);
    expect(needsCare({ ...live, from: MessageAuthor.Me, liveUntil: NOW, stopUntil: NOW + 5 }, NOW)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { type FileMessage, FileStatus, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import { chatInfoData } from '../../src/core/history/chatInfoData.ts';
import { planMessageWrites } from '../../src/core/history/planMessageWrites.ts';
import { mergeRows } from '../../src/core/history/mergeRows.ts';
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

// Each message as last written, by id (see historySaver).
const known = (list: Message[]) => new Map(list.map(message => [message.id, message]));

const plan = planMessageWrites;

describe('planMessageWrites', () => {
  it('writes nothing for an unchanged chat, or one where only progress changed', () => {
    const list = [text('a'), file];
    const first = plan(new Map(), list, new Map());

    expect(first.upserts.map(row => row.id)).toEqual(['a', 'f']);

    const again = plan(known(list), [list[0], { ...file, transferred: 9 }], first.positions);

    expect(again.upserts).toEqual([]);
    expect(again.deletes).toEqual([]);
  });

  it('puts a new message after the chat\'s last place, without moving anything', () => {
    const [a, b, c] = ['a', 'b', 'c'].map(id => text(id));
    const first = plan(new Map(), [a, b], new Map());

    expect([...first.positions.values()]).toEqual([1, 2]);

    const next = plan(known([a, b]), [a, b, c], first.positions);

    expect(next.upserts.map(row => row.id)).toEqual(['c']);
    expect(next.positions.get('c')).toBe(3);
  });

  it('places only grow: past one being deleted, and for one moved to the end', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(id => text(id));
    const saved = new Map([['a', 1], ['b', 2], ['c', 3]]);
    // c is deleted as d comes: d never takes its place.
    const past = plan(known([a, b, c]), [a, b, d], saved);

    expect(past.deletes).toEqual(['c']);
    expect(past.positions.get('d')).toBe(4);

    // Send again moves a to the end.
    const moved = plan(known([a, b, c]), [b, c, a], saved);

    expect(moved.upserts.map(row => [row.id, row.pos])).toEqual([['a', 4]]);
  });

  it('gives every message after one out of place a new place at the end', () => {
    const [a, b, c] = ['a', 'b', 'c'].map(id => text(id));
    const writes = plan(known([a, b]), [a, c, b], new Map([['a', 1], ['b', 2]]));

    expect(writes.upserts.map(row => [row.id, row.pos])).toEqual([['c', 3], ['b', 4]]);
  });

  it('deletes what left, and saves a changed one', () => {
    const a = text('a');
    const b = text('b');
    const first = plan(new Map(), [a, b], new Map());
    const next = plan(known([a, b]), [{ ...a, text: 'new' } as Message], first.positions);

    expect(next.deletes).toEqual(['b']);
    expect(next.upserts.map(row => row.id)).toEqual(['a']);
    expect(JSON.parse(next.upserts[0].data)).toMatchObject({ text: 'new' });
  });

  it('never touches messages that were never loaded', () => {
    const a = text('a');
    const b = text('b');
    // a and b are loaded; saved ones between 2 and 10 aren't.
    const writes = plan(known([a, b]), [a, b], new Map([['a', 2], ['b', 10]]));

    expect(writes.upserts).toEqual([]);
    expect(writes.deletes).toEqual([]);
  });

  it('writes nothing for a page that was just read', () => {
    const a = text('a');
    const b = text('b');
    const c = text('c');
    // b was read later and adopted (see historySaver.adopt).
    const writes = plan(known([a, b, c]), [a, b, c], new Map([['a', 1], ['b', 5], ['c', 9]]));

    expect(writes.upserts).toEqual([]);
  });

  it('keeps one of two messages with the same id', () => {
    const writes = plan(new Map(), [text('a'), text('a')], new Map());

    expect(writes.upserts).toHaveLength(1);
  });
});

describe('a chat\'s own record', () => {
  it('is nothing when there is nothing to keep', () => {
    expect(chatInfoData({ waiting: [], unread: undefined, pins: undefined, seen: undefined })).toBeNull();
  });

  it('holds the waiting list, what is unread, the pins and how far each side has seen', () => {
    expect(JSON.parse(chatInfoData({
      waiting: ['a'],
      unread: { from: 'p.b' },
      pins: undefined,
      seen: undefined,
    }) as string)).toEqual({ waiting: ['a'], unread: { from: 'p.b' } });
    expect(JSON.parse(chatInfoData({ waiting: [], unread: { dot: true }, pins: undefined, seen: undefined }) as string))
      .toEqual({ unread: { dot: true } });
    expect(JSON.parse(chatInfoData({
      waiting: [],
      unread: undefined,
      pins: { mine: ['a'], shared: ['p.b'], sending: [{ id: 'p.b', on: true }] },
      seen: undefined,
    }) as string)).toEqual({ pins: { mine: ['a'], shared: ['p.b'], sending: [{ id: 'p.b', on: true }] } });
    expect(JSON.parse(chatInfoData({
      waiting: [],
      unread: undefined,
      pins: undefined,
      seen: { mine: 'p.b', theirs: { id: 'a', at: 5 } },
    }) as string)).toEqual({ seen: { mine: 'p.b', theirs: { id: 'a', at: 5 } } });
  });
});

describe('needsCare', () => {
  it('only ours not confirmed, our files still to go, live ones and markers', () => {
    expect(needsCare(text('a', { from: MessageAuthor.Me, pending: true }), NOW)).toBe(true);
    expect(needsCare(text('a', { unsure: { page: 'x', tick: 1 } }), NOW)).toBe(true);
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

describe('mergeRows', () => {
  const ids = (list: Message[]) => list.map(message => message.id);

  const row = (id: string, pos: number) => ({ message: text(id), pos });

  it('loads the newest page of a chat, with a gap before it when more is saved', () => {
    const places = new Map<string, number>();
    const merged = mergeRows([], [], places, { rows: [row('c', 3), row('d', 4)], before: null });

    expect(ids(merged.messages)).toEqual(['c', 'd']);
    expect(merged.gaps).toEqual(['c']);
    expect(mergeRows([], [], places, { rows: [row('c', 3)], after: null, before: null }).gaps).toEqual([]);
  });

  it('fills a gap from its end, and closes it at the start of the chat', () => {
    const places = new Map([['c', 3], ['d', 4]]);
    const page = mergeRows([text('c'), text('d')], ['c'], places, { rows: [row('b', 2)], before: 'c' });

    expect(ids(page.messages)).toEqual(['b', 'c', 'd']);
    expect(page.gaps).toEqual(['b']);

    places.set('b', 2);

    const last = mergeRows(page.messages, page.gaps, places, { rows: [row('a', 1)], before: 'b', after: null });

    expect(ids(last.messages)).toEqual(['a', 'b', 'c', 'd']);
    expect(last.gaps).toEqual([]);
  });

  it('puts one message on its own, between gaps, and closes them when what is around it is read', () => {
    const places = new Map([['z', 100]]);
    const one = mergeRows([text('z')], ['z'], places, { rows: [row('m', 50)] });

    expect(ids(one.messages)).toEqual(['m', 'z']);
    expect(one.gaps).toEqual(['m', 'z']);

    places.set('m', 50);

    const after = mergeRows(one.messages, one.gaps, places, {
      rows: [row('n', 60), row('o', 70)],
      after: 'm',
      before: 'z',
    });

    expect(ids(after.messages)).toEqual(['m', 'n', 'o', 'z']);
    expect(after.gaps).toEqual(['m']);
  });

  it('never brings back one deleted here but not yet written, and keeps what is loaded', () => {
    const changed = { ...text('b'), text: 'changed' } as Message;
    const places = new Map([['a', 1], ['b', 2], ['gone', 3], ['d', 4]]);
    const merged = mergeRows([text('a'), changed, text('d')], ['a'], places, {
      rows: [row('b', 2), row('gone', 3), row('d', 4)],
      after: 'a',
    });

    expect(ids(merged.messages)).toEqual(['a', 'b', 'd']);
    expect(merged.messages[1]).toBe(changed);
    expect(merged.added).toEqual([]);
  });

  it('keeps a new message not yet saved where it is', () => {
    const places = new Map([['c', 3]]);
    const merged = mergeRows([text('c'), text('new')], ['c'], places, { rows: [row('b', 2)], before: 'c' });

    expect(ids(merged.messages)).toEqual(['b', 'c', 'new']);
  });

  it('reads on after a stretch further back, and joins it to the newest one when the page reaches it', () => {
    // A stretch gone to (b, c) and the newest one (g, h), with d, e, f saved between them.
    const places = new Map([['b', 2], ['c', 3], ['g', 7], ['h', 8]]);
    const list = [text('b'), text('c'), text('g'), text('h')];
    const short = mergeRows(list, ['b', 'g'], places, { rows: [row('d', 4)], after: 'c' });

    expect(ids(short.messages)).toEqual(['b', 'c', 'd', 'g', 'h']);
    expect(short.gaps).toEqual(['b', 'g']);
    short.added.forEach(({ message, pos }) => places.set(message.id, pos));

    const joined = mergeRows(short.messages, short.gaps, places, {
      rows: [row('e', 5), row('f', 6), row('g', 7), row('h', 8)],
      after: 'd',
      before: null,
    });

    expect(ids(joined.messages)).toEqual(['b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(joined.gaps).toEqual(['b']);
  });
});

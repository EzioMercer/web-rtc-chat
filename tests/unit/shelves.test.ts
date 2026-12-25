import { describe, expect, it } from 'vitest';
import { chatShelves } from '../../src/core/chat/chatShelves.ts';
import { findLinks } from '../../src/core/chat/findLinks.ts';
import { Shelf } from '../../src/core/chat/Shelf.ts';
import { shelvesOf } from '../../src/core/chat/shelvesOf.ts';
import {
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
  NoteType,
} from '../../src/core/chat/types.ts';
import { messageRow } from '../../src/core/history/messageRow.ts';

const text = (id: string, value: string, from = MessageAuthor.Peer): Message => ({
  kind: MessageKind.Text,
  id,
  from,
  text: value,
  at: 1,
});

const file = (id: string, mime: string, extra: Partial<FileMessage> = {}): Message => ({
  kind: MessageKind.File,
  id,
  from: MessageAuthor.Me,
  name: id,
  size: 1,
  mime,
  url: null,
  transferred: 1,
  status: FileStatus.Done,
  at: 1,
  ...extra,
});

describe('findLinks', () => {
  it('finds addresses with a scheme or www.', () => {
    expect(findLinks('see https://example.com/a?b=1#c and www.test.org, or http://x.io')).toEqual([
      'https://example.com/a?b=1#c',
      'www.test.org',
      'http://x.io',
    ]);
  });

  it('leaves out what ends the sentence around it', () => {
    expect(findLinks('Look: https://example.com.')).toEqual(['https://example.com']);
    expect(findLinks('(see https://example.com/a)')).toEqual(['https://example.com/a']);
    expect(findLinks('https://en.wikipedia.org/wiki/Mercury_(planet)')).toEqual([
      'https://en.wikipedia.org/wiki/Mercury_(planet)',
    ]);
  });

  it('finds nothing in plain text', () => {
    expect(findLinks('no links here, not even example.com or www.')).toEqual([]);
    expect(findLinks('ftp://old.example.com')).toEqual([]);
  });
});

describe('shelvesOf', () => {
  it('sorts each kind of message', () => {
    expect(shelvesOf(file('a.png', 'image/png'))).toEqual([Shelf.Media]);
    expect(shelvesOf(file('a.mp4', 'video/mp4'))).toEqual([Shelf.Media]);
    expect(shelvesOf(file('a.pdf', 'application/pdf'))).toEqual([Shelf.Files]);
    expect(shelvesOf(file('v', 'audio/webm', { note: { type: NoteType.Voice, duration: 1 } }))).toEqual([Shelf.Voice]);
    expect(shelvesOf(file('r', 'video/webm', { note: { type: NoteType.Video, duration: 1 } }))).toEqual([Shelf.Voice]);
    expect(shelvesOf(text('t', 'go to https://example.com'))).toEqual([Shelf.Links]);
    expect(shelvesOf(text('t', 'hello'))).toEqual([]);
    expect(shelvesOf(text('n', 'https://example.com', MessageAuthor.System))).toEqual([]);
    expect(shelvesOf({ kind: MessageKind.Location, id: 'l', from: MessageAuthor.Me, lat: 0, lng: 0, at: 1 }))
      .toEqual([]);
    expect(shelvesOf({ kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Peer, at: 1, until: 2 }))
      .toEqual([]);
  });

  it('puts a file with a link in its caption on two', () => {
    const caption = 'from www.test.org';

    expect(shelvesOf(file('a.png', 'image/png', { caption }))).toEqual([Shelf.Media, Shelf.Links]);
    expect(shelvesOf(file('a.pdf', 'application/pdf', { caption }))).toEqual([Shelf.Files, Shelf.Links]);
    expect(shelvesOf(file('a.pdf', 'application/pdf', { caption: 'the bill' }))).toEqual([Shelf.Files]);
  });
});

describe('messageRow', () => {
  it('says which lists the message is on, a bit each', () => {
    expect(messageRow(text('t', 'hello'), 1).shelves).toBe(0);
    expect(messageRow(file('a.png', 'image/png'), 1).shelves).toBe(0b0001);
    expect(messageRow(file('a.pdf', 'application/pdf', { caption: 'www.test.org' }), 1).shelves).toBe(0b1010);
    expect(messageRow(text('t', 'www.test.org'), 1).shelves).toBe(0b1000);
  });
});

describe('chatShelves', () => {
  it('lists each shelf in the chat\'s order, once per version of the chat', () => {
    const chat = [
      file('1.png', 'image/png'),
      text('2', 'www.a.com'),
      file('3.zip', 'application/zip'),
      file('4.jpg', 'image/jpeg', { caption: 'see www.b.com' }),
    ];
    const shelves = chatShelves(chat);

    expect(shelves[Shelf.Media].map(message => message.id)).toEqual(['1.png', '4.jpg']);
    expect(shelves[Shelf.Links].map(message => message.id)).toEqual(['2', '4.jpg']);
    expect(shelves[Shelf.Files].map(message => message.id)).toEqual(['3.zip']);
    expect(shelves[Shelf.Voice]).toEqual([]);
    expect(chatShelves(chat)).toBe(shelves);
    expect(chatShelves([...chat])).not.toBe(shelves);
  });
});

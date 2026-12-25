import { describe, expect, it } from 'vitest';
import { type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { arrivedSince } from '../../src/features/notifications/arrivedSince.ts';

const text = (id: string, from = MessageAuthor.Peer) => (
  { id, from, kind: MessageKind.Text, text: id, at: 1 } as Message);

const marker = (id: string) => ({ id, from: MessageAuthor.Peer, kind: MessageKind.Deleted, at: 1 }) as Message;

type Lists = Record<string, Message[]>;

const chats = (lists: Lists) => Object.fromEntries(Object.entries(lists).map(([key, messages]) => [key, { messages }]));

const said = (before: Lists, after: Lists) => (
  [...arrivedSince(chats(before), chats(after))]
    .map(([key, messages]) => `${key}: ${messages.map(({ id }) => id).join()}`));

describe('arrivedSince', () => {
  it('says what came at the end, in order, by chat', () => {
    expect(said(
      { a: [text('1')], b: [text('x')] },
      { a: [text('1'), text('2'), text('3')], b: [text('x'), text('y')] },
    )).toEqual(['a: 2,3', 'b: y']);
  });

  it('leaves ours and markers out, but not the app\'s notes', () => {
    expect(said(
      { a: [text('1')] },
      { a: [text('1'), text('2', MessageAuthor.Me), marker('3'), text('4', MessageAuthor.System)] },
    )).toEqual(['a: 4']);
  });

  it('says the first message of a new chat', () => {
    expect(said({}, { a: [text('1')] })).toEqual(['a: 1']);
  });

  it('takes no older message for a new one', () => {
    // A page read before them, and the newest one deleted.
    expect(said({ a: [text('5'), text('6')] }, { a: [text('3'), text('4'), text('5'), text('6')] })).toEqual([]);
    expect(said({ a: [text('5'), text('6')] }, { a: [text('5')] })).toEqual([]);
    expect(said({ a: [text('5'), text('6')] }, { a: [] })).toEqual([]);
  });

  it('says nothing when a message only changes', () => {
    const one = text('1');

    expect(said({ a: [one] }, { a: [{ ...one, editedAt: 2 } as Message] })).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { newestAt } from '../../src/core/chat/newestAt.ts';
import { type ChatState, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import { chatList } from '../../src/store/contacts/chatList.ts';
import { ContactAction } from '../../src/features/contacts/ContactActions/ContactAction.ts';
import { contactActions } from '../../src/features/contacts/ContactActions/contactActions.ts';
import { chatPickEnded, chatPickToggled, pickStarted, pickToggled, uiReducer } from '../../src/store/ui/uiSlice.ts';
import { newChat } from '../../src/core/chat/newChat.ts';

const contact = (id: string, extra: Partial<Contact> = {}): Contact => ({
  id,
  name: id,
  favourite: false,
  blocked: false,
  archived: false,
  verified: false,
  safety: '',
  identity: '',
  myKey: '',
  secrets: [],
  sendSecret: '',
  lastConnected: null,
  ...extra,
});

const text = (id: string, at: number): Message => (
  { kind: MessageKind.Text, id, at, from: MessageAuthor.Peer, text: id }
);

const marker = (id: string, at: number) => ({ kind: MessageKind.Deleted, id, at }) as unknown as Message;

const chat = (conversations: Record<string, Message[]>, gaps: Record<string, string[]> = {}): ChatState => (
  Object.fromEntries(Object.entries(conversations)
    .map(([key, messages]) => [key, { ...newChat(), messages, gaps: gaps[key] ?? [] }]))
);

const ids = (contacts: Contact[]) => contacts.map(({ id }) => id);

describe('the newest message', () => {
  it('is the last one, a deleted message\'s marker left out', () => {
    expect(newestAt([text('a', 10), text('b', 20)])).toBe(20);
    expect(newestAt([text('a', 10), marker('m', 30)])).toBe(10);
  });

  it('is the last marker when only markers are loaded, and none in an empty chat', () => {
    expect(newestAt([marker('m', 5), marker('n', 7)])).toBe(7);
    expect(newestAt([])).toBeNull();
    expect(newestAt(undefined)).toBeNull();
  });
});

describe('the chat list', () => {
  const contacts = [contact('a'), contact('b'), contact('c'), contact('d')];

  it('puts the chat with the newest message first', () => {
    const state = chat({ a: [text('1', 10)], b: [text('2', 30)], c: [text('3', 20)] });

    expect(ids(chatList(contacts, state, null))).toEqual(['b', 'c', 'a']);
  });

  it('moves a chat up when a message comes', () => {
    const before = chat({ a: [text('1', 10)], b: [text('2', 30)] });
    const after = chat({ a: [text('1', 10), text('3', 40)], b: [text('2', 30)] });

    expect(ids(chatList(contacts, before, null))).toEqual(['b', 'a']);
    expect(ids(chatList(contacts, after, null))).toEqual(['a', 'b']);
  });

  it('leaves out chats without messages, but the open one, on top while empty', () => {
    const state = chat({ a: [text('1', 10)], b: [marker('m', 50)], c: [] });

    expect(ids(chatList(contacts, state, null))).toEqual(['a']);
    expect(ids(chatList(contacts, state, 'd'))).toEqual(['d', 'a']);
    expect(ids(chatList(contacts, state, 'a'))).toEqual(['a']);
  });

  it('counts a chat with unloaded messages, by its newest loaded one', () => {
    const state = chat({ a: [text('1', 10)], b: [marker('m', 50)] }, { b: ['m'] });

    expect(ids(chatList(contacts, state, null))).toEqual(['b', 'a']);
  });

  it('keeps the contacts\' order for the same moment', () => {
    const state = chat({ c: [text('1', 10)], a: [text('2', 10)] });

    expect(ids(chatList(contacts, state, null))).toEqual(['a', 'c']);
  });
});

describe('the actions on chats', () => {
  const NOW = 1000;
  const EVERYTHING = { favourite: true, archived: true, blocked: true, snoozedUntil: NOW + 1 };

  it('offers all of one chat\'s, Contact info and Rename only for one', () => {
    expect(contactActions([contact('a')], false, NOW)).toEqual([
      ContactAction.Info,
      ContactAction.Unread,
      ContactAction.Rename,
      ContactAction.Favourite,
      ContactAction.Snooze,
      ContactAction.Archive,
      ContactAction.RemoveChat,
      ContactAction.Block,
      ContactAction.Delete,
    ]);
    expect(contactActions([contact('a'), contact('b')], true, NOW)).toEqual([
      ContactAction.Read,
      ContactAction.Favourite,
      ContactAction.Snooze,
      ContactAction.Archive,
      ContactAction.RemoveChat,
      ContactAction.Block,
      ContactAction.Delete,
    ]);
  });

  it('turns something on while any lacks it, off only when all have it', () => {
    const some = [contact('a', EVERYTHING), contact('b')];
    const all = [
      contact('a', EVERYTHING),
      contact('b', EVERYTHING),
    ];

    expect(contactActions(some, false, NOW)).toEqual(expect.arrayContaining([
      ContactAction.Favourite,
      ContactAction.Snooze,
      ContactAction.Archive,
      ContactAction.Block,
    ]));
    expect(contactActions(all, false, NOW)).toEqual(expect.arrayContaining([
      ContactAction.Unfavourite,
      ContactAction.Unsnooze,
      ContactAction.Unarchive,
      ContactAction.Unblock,
    ]));
  });

  it('offers Snooze again once a snooze has ended', () => {
    const snoozed = [contact('a', { snoozedUntil: NOW })];

    expect(contactActions(snoozed, false, NOW - 1)).toContain(ContactAction.Unsnooze);
    expect(contactActions(snoozed, false, NOW)).toContain(ContactAction.Snooze);
  });

  it('offers nothing for no chats', () => {
    expect(contactActions([], true, NOW)).toEqual([]);
  });
});

describe('selecting chats', () => {
  const start = uiReducer(undefined, { type: '' });

  it('ticks and unticks, and ends with the last one', () => {
    let state = uiReducer(start, chatPickToggled('a'));

    expect(state.chatPicking).toEqual(['a']);
    state = uiReducer(state, chatPickToggled('b'));
    expect(state.chatPicking).toEqual(['a', 'b']);
    state = uiReducer(state, chatPickToggled('a'));
    expect(state.chatPicking).toEqual(['b']);
    state = uiReducer(state, chatPickToggled('b'));
    expect(state.chatPicking).toBeNull();
    expect(uiReducer(uiReducer(start, chatPickToggled('a')), chatPickEnded()).chatPicking).toBeNull();
  });

  it('is one selection at a time, with selected messages', () => {
    const messages = uiReducer(start, pickStarted({ key: 'a', ids: ['m'] }));
    const chats = uiReducer(messages, chatPickToggled('a'));

    expect(chats.picking).toBeNull();
    expect(chats.chatPicking).toEqual(['a']);
    expect(uiReducer(chats, pickStarted({ key: 'a', ids: ['m'] })).chatPicking).toBeNull();
    expect(uiReducer(chats, pickToggled({ key: 'a', id: 'm' })).chatPicking).toBeNull();
  });
});

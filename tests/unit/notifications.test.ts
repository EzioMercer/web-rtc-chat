import { describe, expect, it } from 'vitest';
import { newChat } from '../../src/core/chat/newChat.ts';
import { type ChatState, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import type { Contact } from '../../src/core/contacts/types.ts';
import type { Translate } from '../../src/core/i18n/types.ts';
import type { Arrived } from '../../src/features/notifications/arrivedSince.ts';
import { newsIn } from '../../src/features/notifications/newsIn.ts';
import { newsWords } from '../../src/features/notifications/newsWords.ts';
import { stillNew } from '../../src/features/notifications/stillNew.ts';
import type { NewsItem } from '../../src/features/notifications/types.ts';

const text = (id: string, from = MessageAuthor.Peer) => (
  { id, from, kind: MessageKind.Text, text: `words of ${id}`, at: 1 } as Message);

const contact = (id: string, snoozedUntil?: number) => ({ id, name: id.toUpperCase(), snoozedUntil }) as Contact;

const chat = (messages: Message[], from?: string) => ({ ...newChat(), messages, unread: { from } });

const items = (...all: string[]): NewsItem[] => all.map((item) => {
  const [key, id] = item.split('/');

  return { chat: key, id };
});

const TIME = 1000;

describe('newsIn: what is worth a notification', () => {
  const arrived: Arrived = new Map([
    ['ann', [text('1'), text('2', MessageAuthor.System), text('3')]],
    ['bob', [text('4')]],
    ['manual', [text('5')]],
  ]);

  it('is their messages, not the app\'s notes', () => {
    expect(newsIn(arrived, [contact('ann'), contact('bob')], TIME))
      .toEqual(items('ann/1', 'ann/3', 'bob/4', 'manual/5'));
  });

  it('is in the order it came, whichever the chat', () => {
    const at = (id: string, time: number) => ({ ...text(id), at: time }) as Message;

    expect(newsIn(new Map([['ann', [at('1', 10), at('2', 30)]], ['bob', [at('3', 20)]]]), [], TIME))
      .toEqual(items('ann/1', 'bob/3', 'ann/2'));
  });

  it('is nothing from a chat while it is snoozed', () => {
    expect(newsIn(arrived, [contact('ann', TIME + 1), contact('bob', TIME)], TIME))
      .toEqual(items('bob/4', 'manual/5'));
  });
});

describe('stillNew: what is left to tell', () => {
  const deleted = { id: '2', from: MessageAuthor.Peer, kind: MessageKind.Deleted, at: 1 } as Message;

  const left = (chats: ChatState, all: NewsItem[], looking = true, contacts = [contact('ann')]) => (
    stillNew(all, { chat: chats, contacts: { list: contacts } }, TIME, looking).map(({ id }) => id));

  it('is what they haven\'t seen', () => {
    const chats = { ann: chat([text('1'), text('2'), text('3')], '3') };

    expect(left(chats, items('ann/1', 'ann/2', 'ann/3'))).toEqual(['3']);
    expect(left({ ann: chat([text('1')]) }, items('ann/1'))).toEqual([]);
  });

  it('is all of it while they are elsewhere, seen or not', () => {
    expect(left({ ann: chat([text('1'), text('2')]) }, items('ann/1', 'ann/2'), false)).toEqual(['1', '2']);
  });

  it('is nothing deleted, gone with its chat, or snoozed since', () => {
    expect(left({ ann: chat([text('1'), deleted], '1') }, items('ann/1', 'ann/2'), false)).toEqual(['1']);
    expect(left({}, items('ann/1'), false)).toEqual([]);
    expect(left({ ann: chat([text('1')], '1') }, items('ann/1'), false, [contact('ann', TIME + 1)])).toEqual([]);
  });
});

describe('newsWords: what a notification says', () => {
  const t = ((key: string, values: Record<string, unknown> = {}) => (key === 'news.messages'
    ? `${String(values.count)} new`
    : `${String(values.name)}: ${String(values.text)}`)) as Translate;

  const say = (all: NewsItem[], names: boolean, words: boolean) => {
    const { title, body, chat: key, count } = newsWords(
      all.map(item => ({ ...item, message: text(item.id) })),
      { names, text: words },
      id => id.toUpperCase(),
      t,
    );

    return [title, body, key, count];
  };

  it('is only how many, unless more is chosen', () => {
    expect(say(items('ann/1'), false, false)).toEqual(['1 new', '', 'ann', 1]);
    expect(say(items('ann/1', 'bob/2'), false, false)).toEqual(['2 new', '', '', 2]);
  });

  it('has the newest one\'s words without a name', () => {
    expect(say(items('ann/1', 'bob/2'), false, true)).toEqual(['2 new', 'words of 2', '', 2]);
  });

  it('has names without words', () => {
    expect(say(items('ann/1'), true, false)).toEqual(['ANN', '1 new', 'ann', 1]);
    expect(say(items('ann/1', 'bob/2', 'ann/3'), true, false)).toEqual(['3 new', 'ANN, BOB', '', 3]);
  });

  it('has both', () => {
    expect(say(items('ann/1'), true, true)).toEqual(['ANN', 'words of 1', 'ann', 1]);
    expect(say(items('ann/1', 'ann/2'), true, true)).toEqual(['ANN · 2 new', 'words of 2', 'ann', 2]);
    expect(say(items('ann/1', 'bob/2'), true, true)).toEqual(['2 new', 'BOB: words of 2', '', 2]);
  });

  it('is nothing for nothing, and cuts a long text', () => {
    expect(say([], true, true)).toEqual(['', '', '', 0]);

    const long = { ...items('ann/1')[0], message: { ...text('1'), text: 'x'.repeat(5000) } as Message };

    expect(newsWords([long], { names: false, text: true }, () => '', t).body).toBe(`${'x'.repeat(120)}…`);
  });
});

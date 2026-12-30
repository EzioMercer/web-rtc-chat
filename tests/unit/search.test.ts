import type { UnknownAction } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import { textOf } from '../../src/core/chat/textOf.ts';
import { FileStatus, type Message, MessageAuthor, MessageKind, NoteType } from '../../src/core/chat/types.ts';
import { askedPieces } from '../../src/core/search/askedPieces.ts';
import { SNIPPET_LENGTH } from '../../src/core/search/config.ts';
import { foundAs } from '../../src/core/search/foundAs.ts';
import { litIn } from '../../src/core/search/litIn.ts';
import { searchedText } from '../../src/core/search/searchedText.ts';
import { searchMatch } from '../../src/core/search/searchMatch.ts';
import { wordsIn } from '../../src/core/search/wordsIn.ts';
import { litOf } from '../../src/features/chat/MessageRow/litOf.ts';
import type { Goal, ShownMessage } from '../../src/features/chat/MessageRow/types.ts';
import {
  conversationSelected,
  findEnded,
  findStarted,
  goalSet,
  searchChanged,
  uiReducer,
} from '../../src/store/ui/uiSlice.ts';
import { plainText } from '../../src/utils/plainText.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';
import { toSpeech } from '../../src/core/speech/toSpeech.ts';

const words = (text: string) => wordsIn(text).map(({ word }) => word);

const finds = (text: string, typed: string) => litIn(text, typed).all;

const lit = (text: string, typed: string) => litIn(text, typed).spans
  .map(({ at, length }) => text.slice(at, at + length));

const text = (words: string, more: object = {}) => (
  { kind: MessageKind.Text, id: 'a', from: MessageAuthor.Me, text: words, at: 5, ...more }) as Message;

const file = (more: object) => (
  {
    kind: MessageKind.File,
    id: 'f',
    from: MessageAuthor.Peer,
    name: 'Report 2024.pdf',
    size: 1,
    mime: '',
    url: null,
    transferred: 1,
    status: FileStatus.Done,
    at: 5,
    ...more,
  }) as Message;

describe('letters compared', () => {
  it.each([
    ['İSTANBUL', 'istanbul'],
    ['ISPARTA ılık', 'isparta ilik'],
    ['École Ünal', 'ecole unal'],
    ['Ёлка', 'елка'],
    ['Straße', 'strasse'],
    ['Łódź', 'lodz'],
    ['gəlirəm', 'gelirem'],
    ['ΟΔΟΣ', 'οδοσ'],
    ['مُحَمَّد', 'محمد'],
    ['أحمد', 'احمد'],
    ['ｶﾞｷﾞ', 'がぎ'],
    ['カタカナ', 'かたかな'],
    ['ﬁn', 'fin'],
  ])('%s is %s', (from, to) => expect(plainText(from)).toBe(plainText(to)));

  it.each([
    ['का', 'की'],
    ['か', 'が'],
    ['は', 'ぱ'],
  ])('%s isn\'t %s', (one, other) => {
    expect(plainText(one)).not.toBe(plainText(other));
    expect(plainText(other)).not.toContain(plainText(one));
  });
});

describe('the words of a text', () => {
  it.each([
    ['Meeting tomorrow, 10:30!', ['meeting', 'tomorrow', '10', '30']],
    ['don\'t e-mail a@b.com', ['don', 't', 'e', 'mail', 'a', 'b', 'com']],
    ['我们明天见', ['我', '们', '明', '天', '见']],
    ['iPhone15的', ['iphone15', '的']],
    ['会議はABC', ['会', '議', 'は', 'abc']],
    ['ok👍🏽👍', ['ok', '👍', '👍']],
    ['❤️ 🇦🇿', ['❤', '🇦🇿']],
    ['می‌خواهم', [plainText('میخواهم')]],
    [' ,.!-\u200b ', []],
  ])('%s', (from, expected) => expect(words(from)).toEqual(expected));

  it('are where they stand in it', () => {
    const from = 'Où est  Élodie?';

    expect(wordsIn(from).map(({ at, length }) => from.slice(at, at + length))).toEqual(['Où', 'est', 'Élodie']);
  });
});

describe('a search', () => {
  it.each([
    ['Buy meat', 'me'],
    ['Buy meat', 'MEAT b'],
    ['Kitablar buradadır', 'kitab'],
    ['See you at 10:30', '10:30'],
    ['See you at 10:30', '10:3'],
    ['我们明天见面吧', '明天'],
    ['我们明天见面吧', '见'],
    ['会議のカタカナ', 'かた'],
    ['한국에서 왔어요', '한국'],
    ['한국에서 왔어요', '하'],
    ['हम कल मिलेंगे', 'मिले'],
    ['hello 😀', '😀'],
  ])('in "%s" finds %s', (from, typed) => expect(finds(from, typed)).toBe(true));

  it.each([
    ['приехал', 'ехал'],
    ['Buy meat', 'buy milk'],
    ['10 and then 30', '10:30'],
    ['天明', '明天'],
    ['が', 'か'],
    ['anything', ''],
    ['anything', ' ,.'],
  ])('in "%s" doesn\'t find "%s"', (from, typed) => expect(finds(from, typed)).toBe(false));

  it('lights up what was typed, each place once', () => {
    expect(lit('Buy meat for the Meeting', 'me')).toEqual(['me', 'Me']);
    expect(lit('Meet me at the meeting', 'me meet')).toEqual(['Meet', 'me', 'meet']);
    expect(lit('我们明天见，明天', '明天')).toEqual(['明天', '明天']);
    expect(lit('at 10:30, not 10', '10:30')).toEqual(['10:30']);
    expect(lit('at 10:30', '10:3')).toEqual(['10:3']);
    expect(lit('aaaa', 'a aa aaa')).toEqual(['aaa']);
  });

  it.each([
    ['Élodie', 'elo', 'Élo'],
    ['E\u0301lodie', 'e', 'E\u0301'],
    ['İstanbul', 'ist', 'İst'],
    ['Straßen', 'stras', 'Straß'],
    ['ﬁnally', 'f', 'ﬁ'],
    ['soft\u00adly', 'softl', 'soft\u00adl'],
    ['한국에서', '하', '한'],
    ['मिलेंगे', 'मिले', 'मिलें'],
    ['مُحَمَّد', 'مح', 'مُحَ'],
    ['カタカナ', 'かた', 'カタ'],
  ])('in "%s" lights up whole letters for "%s": %s', (from, typed, shown) => expect(lit(from, typed)).toEqual([shown]));

  it('is told to SQLite as phrases, with nothing of what was typed but its words', () => {
    const match = (typed: string) => searchMatch(askedPieces(typed));

    expect(match('Buy  "me')).toBe('"buy" * AND "me" *');
    expect(match('明天 10:30')).toBe('"明 天" * AND "10 30" *');
    expect(match('a" OR b* NEAR(c) -d ^e {f}:g')).toBe(
      '"a" * AND "or" * AND "b" * AND "near c" * AND "d" * AND "e" * AND "f g" *',
    );
    expect(askedPieces(' "*" ')).toEqual([]);
  });
});

describe('what of a message is searched', () => {
  it('its words, a file\'s name and caption; not what the app wrote', () => {
    expect(searchedText(text('hi'))).toBe('hi');
    expect(searchedText(text('', { from: MessageAuthor.System, notice: { key: 'x' } }))).toBe('');
    expect(searchedText(file({}))).toBe('Report 2024.pdf');
    expect(searchedText(file({ caption: 'for Anna' }))).toBe('Report 2024.pdf\nfor Anna');
    expect(searchedText(file({ name: 'voice-1.webm', note: { type: NoteType.Voice, duration: 1 } }))).toBe('');
    expect(searchedText({ kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Peer, at: 1 })).toBe('');
  });

  it('is shown whole when short, with the words found', () => {
    const asked = { typed: 'anna rep', scope: SearchScope.All, group: 4 };

    expect(foundAs('c', file({ caption: 'for Anna' }), null, asked)).toEqual({
      group: 4,
      chat: 'c',
      id: 'f',
      from: MessageAuthor.Peer,
      at: 5,
      text: 'Report 2024.pdf\nfor Anna',
      spans: [{ at: 0, length: 3 }, { at: 20, length: 4 }],
      mime: '',
    });
  });

  it('has when the words were said, and only what is asked for', () => {
    const note = file({ name: 'v.webm', mime: 'audio/webm', note: { type: NoteType.Voice, duration: 3_000 } });
    const speech = toSpeech('en', [
      { text: 'Bring', start: 0.2, end: 0.6 },
      { text: 'tickets', start: 1.5, end: 2 },
    ]);

    expect(foundAs('c', note, speech, { typed: 'tick', scope: SearchScope.All, group: 0 })).toMatchObject({
      text: 'Bring tickets',
      spans: [{ at: 6, length: 4 }],
      time: 1_500,
      note: NoteType.Voice,
    });
    expect(foundAs('c', note, speech, { typed: 'tick', scope: SearchScope.Text, group: 0 }).spans).toEqual([]);

    const spoken = { typed: 'tick', scope: SearchScope.Voice, group: 0 };

    expect(foundAs('c', text('tickets'), null, spoken).spans).toEqual([]);
  });

  it('a long one only around the first word found, cut between words', () => {
    const long = `${'before '.repeat(50)}needle ${'after '.repeat(50)}`;
    const found = foundAs('c', text(long), null, { typed: 'needle', scope: SearchScope.All, group: 0 });
    const [span] = found.spans;

    expect(found.text).toMatch(/^…before (before )+needle after .*after…$/);
    expect(found.text.length).toBeLessThanOrEqual(SNIPPET_LENGTH + 2);
    expect(found.text.slice(span.at, span.at + span.length)).toBe('needle');

    const start = foundAs('c', text(long), null, { typed: 'before', scope: SearchScope.All, group: 0 });

    expect(start.text).toMatch(/^before before .*before…$/);
    expect(start.spans.every(({ at, length }) => start.text.slice(at, at + length) === 'before')).toBe(true);
  });

  it('the beginning of a very long word found', () => {
    const long = text(`${'a '.repeat(500)}${'x'.repeat(1000)}`);
    const found = foundAs('c', long, null, { typed: 'xx', scope: SearchScope.All, group: 2 });

    expect(found.text).toMatch(/^…(a )+x{100,}…$/);
    expect(found.text.length).toBeLessThanOrEqual(SNIPPET_LENGTH + 2);
  });
});

describe('a message gone to', () => {
  const words = (message: ShownMessage, goal: Goal | null) => litOf(message, goal)?.spans
    .map(({ at, length }) => textOf(message)?.slice(at, at + length));

  it('has the words searched for lit up, in a text or a caption', () => {
    expect(words(text('Meet me at the meeting') as ShownMessage, { id: 'a', words: 'mee' }))
      .toEqual(['Mee', 'mee']);
    expect(words(file({ caption: 'the plan' }) as ShownMessage, { id: 'f', words: 'pla' })).toEqual(['pla']);
    expect(litOf(text('Meet') as ShownMessage, { id: 'a', words: 'mee', stays: true })?.stays).toBe(true);
  });

  it('stands out itself when they aren\'t in its words', () => {
    expect(litOf(file({}) as ShownMessage, { id: 'f', words: 'report' })).toBeUndefined();
    expect(litOf(text('Edited since') as ShownMessage, { id: 'a', words: 'mee' })).toBeUndefined();
    expect(litOf(text('Meet') as ShownMessage, null)).toBeUndefined();
  });

  it('has the part a reply answers lit up, only where it is', () => {
    expect(words(text('one two two') as ShownMessage, { id: 'a', part: { at: 8, text: 'two' } })).toEqual(['two']);
    expect(litOf(text('one two') as ShownMessage, { id: 'a', part: { at: 8, text: 'two' } })).toBeUndefined();
  });
});

describe('searching in the open chat', () => {
  const apply = (...actions: UnknownAction[]) => actions.reduce(uiReducer, uiReducer(undefined, { type: '' }));

  const goal = { key: 'anna', id: 'm', words: 'mee', stays: true };

  it('is over, with what it lit up, when another chat opens or it ends', () => {
    const begun = [conversationSelected('anna'), findStarted('anna'), goalSet(goal)];

    expect(apply(...begun)).toMatchObject({ finding: 'anna', goal });
    expect(apply(...begun, conversationSelected('boris'))).toMatchObject({ finding: null, goal: null });
    expect(apply(...begun, findEnded())).toMatchObject({ selected: 'anna', finding: null, goal: null });
  });

  it('leaves the search in all chats alone', () => {
    const begun = [searchChanged('me'), conversationSelected('anna'), findStarted('anna')];

    expect(apply(...begun, findEnded()).search).toBe('me');
  });
});

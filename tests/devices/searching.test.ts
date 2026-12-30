import { describe, expect, it } from 'vitest';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import { createPair, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';

// What a search on a device finds, in its order, with the words found in brackets.
const find = async (side: Side, typed: string, limit = 50) => (
  await side.finish(app => app.searchMessages(typed, SearchScope.All, limit, new AbortController().signal))
).map(({ text, spans }) => spans.reduceRight(
  (whole, { at, length }) => `${whole.slice(0, at)}[${whole.slice(at, at + length)}]${whole.slice(at + length)}`,
  text,
));

const write = async ({ clock }: Pair, side: Side, chat: string, ...words: string[]) => {
  for (const text of words) {
    side.do(app => app.sendMessage(chat, text));
    await clock.pass(1_000);
  }

  await clock.pass(MINUTE);
};

const idOf = (side: Side, chat: string, text: string) => {
  const message = side.messages(chat).find(one => 'text' in one && one.text === text);

  if (!message) {
    throw new Error(`No message "${text}"`);
  }

  return message.id;
};

describe('searching the messages', () => {
  it('finds the beginnings of words in every chat, ours and theirs, the newest first', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    await write(pair, anna, anna.chat, 'Buy milk', 'Meeting tomorrow');
    await write(pair, boris, boris.chat, 'I like meat');
    await write(pair, anna, NOTES_KEY, 'The meeting is at 10:30');

    expect(await find(anna, 'me')).toEqual([
      'The [me]eting is at 10:30',
      'I like [me]at',
      '[Me]eting tomorrow',
    ]);
    expect(await find(anna, 'tom MEET')).toEqual(['[Meet]ing [tom]orrow']);
    expect(await find(anna, '10:30')).toEqual(['The meeting is at [10:30]']);
    expect(await find(anna, 'eeting')).toEqual([]);
    expect(await find(anna, ' ')).toEqual([]);
    expect(await find(anna, 'me', 2)).toHaveLength(2);
    // Nothing typed is read as SQLite's own words.
    expect(await find(anna, '"me" OR NOT * NEAR(')).toEqual([]);
  });

  it('puts first what is nearest to what was typed, in whatever chat and however old', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    await write(pair, boris, boris.chat, 'Meet Tom at six', 'Meeting tomorrow');
    await write(pair, anna, NOTES_KEY, 'Let us meet with Tom', 'Tom, meet Anna');
    await write(pair, anna, anna.chat, 'Sure, tomorrow we meet at the station then', 'Buy milk');

    expect(await find(anna, 'meet tom')).toEqual([
      '[Meet] [Tom] at six',
      'Let us [meet] with [Tom]',
      '[Meet]ing [tom]orrow',
      'Sure, [tom]orrow we [meet] at the station then',
      '[Tom], [meet] Anna',
    ]);

    // One chat goes by time, as its arrows do.
    const inChat = await anna.finish(app => app.searchChat(anna.chat, 'meet tom', SearchScope.All, 50));

    expect(inChat).toEqual(['Sure, tomorrow we meet at the station then', 'Meeting tomorrow', 'Meet Tom at six']
      .map(text => idOf(anna, anna.chat, text)));
  });

  it('gives nothing once something else is typed', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const typing = new AbortController();

    await write(pair, anna, NOTES_KEY, 'plums');

    const running = anna.do(app => app.searchMessages('plum', SearchScope.All, 50, typing.signal));

    typing.abort();
    expect(await anna.wait(running)).toEqual([]);
    expect(await find(anna, 'plum')).toEqual(['[plum]s']);
  });

  it('puts first the words with the accents typed, and only then', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await write(pair, anna, NOTES_KEY, 'Ещё раз', 'Еще раз', 'Café', 'Cafe');

    expect(await find(anna, 'ещё')).toEqual(['[Ещё] раз', '[Еще] раз']);
    expect(await find(anna, 'еще')).toEqual(['[Еще] раз', '[Ещё] раз']);
    expect(await find(anna, 'café')).toEqual(['[Café]', '[Cafe]']);
    expect(await find(anna, 'cafe')).toEqual(['[Cafe]', '[Café]']);
  });

  it('finds one character where words have no spaces', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await write(pair, anna, NOTES_KEY, '我们明天见面吧', '会議は三時から', '한국어');

    expect(await find(anna, '见')).toEqual(['我们明天[见]面吧']);
    expect(await find(anna, '明天')).toEqual(['我们[明天]见面吧']);
    expect(await find(anna, '天明')).toEqual([]);
    expect(await find(anna, '하')).toEqual(['[한]국어']);
  });

  it('follows what is edited, deleted and deleted with its chat, also after a reload', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;

    await write(pair, anna, anna.chat, 'first apple', 'second apple', 'third apple');

    const first = idOf(anna, anna.chat, 'first apple');

    anna.do(app => app.editMessage(anna.chat, first, 'first pear'));
    anna.do(app => app.deleteMessage(anna.chat, idOf(anna, anna.chat, 'second apple'), true));
    await clock.pass(MINUTE);

    for (const side of [anna, boris]) {
      expect(await find(side, 'apple')).toEqual(['third [apple]']);
      expect(await find(side, 'pear')).toEqual(['first [pear]']);
      await side.reload();
      expect(await find(side, 'apple')).toEqual(['third [apple]']);
      expect(await find(side, 'first')).toEqual(['[first] pear']);
    }

    anna.do(app => app.removeChat(anna.chat));
    await clock.pass(MINUTE);
    expect(await find(anna, 'apple')).toEqual([]);
    expect(await find(boris, 'apple')).toEqual(['third [apple]']);
  });

  it('finds the names and captions of files, not what the app writes itself', async () => {
    const pair = await createPair();
    const { anna, clock } = pair;

    const plan = anna.file('Holiday plan.txt', 'x');

    await anna.finish(app => app.sendFiles(NOTES_KEY, [plan], { caption: 'For grandma' }));
    await clock.pass(MINUTE);

    expect(await find(anna, 'holiday')).toEqual(['[Holiday] plan.txt\nFor grandma']);
    expect(await find(anna, 'grandma')).toEqual(['Holiday plan.txt\nFor [grandma]']);
  });

  it('gives the messages of one chat that have it, the last first', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await write(pair, anna, anna.chat, 'one apple', 'two pears', 'three apples');
    await write(pair, anna, NOTES_KEY, 'apple of mine');

    const found = await anna.finish(app => app.searchChat(anna.chat, 'apple', SearchScope.All, 50));

    expect(found).toEqual([idOf(anna, anna.chat, 'three apples'), idOf(anna, anna.chat, 'one apple')]);
  });

  it('finds what isn\'t saved too: a temporary identity\'s chats', async () => {
    const pair = await createPair();
    const { anna } = pair;

    expect(await anna.finish(app => app.updateProtection({ mode: ProtectionMode.Temporary }))).toBe(true);
    await write(pair, anna, NOTES_KEY, 'an old plum', 'a new plum');
    await write(pair, anna, anna.chat, 'plums for you');

    expect(anna.app.data.isOpen()).toBe(false);
    expect(await find(anna, 'plum')).toEqual(['a new [plum]', 'an old [plum]', '[plum]s for you']);
    expect(await find(anna, 'plum', 1)).toEqual(['a new [plum]']);
    expect(await anna.finish(app => app.searchChat(NOTES_KEY, 'plum', SearchScope.All, 50))).toHaveLength(2);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import emojiList from '../../src/core/emoji/emojiList.json';
import { emojiIndex } from '../../src/core/emoji/emojiIndex.ts';
import { searchEmoji } from '../../src/core/emoji/searchEmoji.ts';
import type { EmojiList, ListedEmoji } from '../../src/core/emoji/types.ts';
import english from '../../src/locales/emoji/en.json';
import russian from '../../src/locales/emoji/ru.json';
import japanese from '../../src/locales/emoji/ja.json';

const drawn = vi.hoisted(() => ({ fails: new Set<string>(), asked: [] as string[] }));

vi.mock('../../src/core/emoji/canDrawEmoji.ts', () => ({
  canDrawEmoji: (emoji: string) => {
    drawn.asked.push(emoji);

    return !drawn.fails.has(emoji);
  },
}));

const list = emojiList as EmojiList;
const all = list.groups.flat().map(([emoji]) => emoji);

describe('the emoji list', () => {
  it('has Unicode\'s nine groups, each emoji once, no skin tones or parts', () => {
    expect(list.groups).toHaveLength(9);
    expect(new Set(all).size).toBe(all.length);
    expect(all.some(emoji => /\p{Emoji_Modifier}/u.test(emoji))).toBe(false);
    expect(list.groups[0][0][0]).toBe('😀');
    expect(list.groups[8].map(([emoji]) => emoji)).toContain('🇦🇿');
  });

  it('names every emoji in English', () => {
    expect(all.every(emoji => (english as Record<string, string>)[emoji])).toBe(true);
    expect((english as Record<string, string>)['😹'].split('|')[0]).toBe('cat with tears of joy');
  });
});

describe('searchEmoji', () => {
  const index = emojiIndex([english]);

  const search = (query: string) => searchEmoji(index, all, query);

  it('finds by a word, whole words first', () => {
    const cats = search('cat');

    expect(cats).toEqual(expect.arrayContaining(['😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾', '🐱', '🐈']));
    expect(cats.indexOf('🐱')).toBeLessThan(cats.indexOf('🫴'));
  });

  it('needs every typed word, in any case and with accents or not', () => {
    expect(search('Cat  FACE')).toContain('😹');
    expect(search('cat face')).not.toContain('🐈');
    expect(searchEmoji(emojiIndex([{ '☕': 'café' }]), ['☕'], 'cafe')).toEqual(['☕']);
  });

  it('makes its index once for the same words', () => {
    const both = emojiIndex([russian, english]);

    expect(emojiIndex([russian, english])).toBe(both);
    expect(emojiIndex([english])).not.toBe(both);
    expect(emojiIndex([])).toEqual(new Map());
  });

  it('finds nothing for nothing typed or unknown words', () => {
    expect(search('   ')).toEqual([]);
    expect(search('xyzzy')).toEqual([]);
  });

  it('looks through the app\'s language and English together', () => {
    const both = emojiIndex([russian, english]);

    expect(searchEmoji(both, all, 'кот')).toContain('🐱');
    expect(searchEmoji(both, all, 'cat')).toContain('🐱');
  });

  it('finds a word inside another in languages written without spaces', () => {
    expect(searchEmoji(emojiIndex([japanese]), all, '猫')).toContain('😹');
  });
});

describe('drawableEmojis', () => {
  beforeEach(() => {
    vi.resetModules();
    drawn.fails.clear();
    drawn.asked = [];
  });

  const load = async () => (await import('../../src/core/emoji/drawableEmojis.ts')).drawableEmojis;

  const groups: ListedEmoji[][] = [[['😀', 1], ['🥹', 14], ['🫠', 14], ['🫨', 15]], [['🇦🇿', 2], ['🇹🇷', 2]]];

  it('draws one of each kind and judges the others by it', async () => {
    drawn.fails.add('🥹');
    drawn.fails.add('🇦🇿');

    const drawable = (await load())(groups);

    expect(groups.flat().filter(drawable).map(([emoji]) => emoji)).toEqual(['😀', '🫨']);
    expect(drawn.asked).toEqual(['😀', '🥹', '🫨', '🇦🇿']);
  });

  it('shows everything where the test can\'t work', async () => {
    drawn.fails.add('😀');
    drawn.fails.add('🥹');

    const drawable = (await load())(groups);

    expect(groups.flat().every(drawable)).toBe(true);
  });
});

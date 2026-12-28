import { plainText } from '../../utils/plainText.ts';
import type { Word } from './types.ts';

// Scripts that write no spaces between words: each of their characters is a word, so any of them is found.
const APART = ['Han', 'Hira', 'Kana', 'Thai', 'Laoo', 'Khmr', 'Mymr'].map(script => `\\p{scx=${script}}`).join('');

// One character of those with its marks (also the half-width kana's), an emoji, a flag, or a word: letters, digits and
// what may stand in one unseen (joiners, a soft hyphen).
const WORDS = new RegExp(
  [
    `(?=[\\p{L}\\p{N}])[${APART}][\\p{M}\\uff9e\\uff9f]*`,
    '(?=\\p{So})\\p{Extended_Pictographic}',
    '\\p{Regional_Indicator}{2}',
    `(?:(?![${APART}])[\\p{L}\\p{N}]|[\\p{M}\\u00ad\\u200b-\\u200d\\u2060])+`,
  ].join('|'),
  'gu',
);

// The words of a text, in order, as they are searched.
export const wordsIn = (text: string): Word[] => [...text.matchAll(WORDS)]
  .map(({ 0: found, index }) => ({ word: plainText(found), at: index, length: found.length }))
  .filter(({ word }) => word !== '');

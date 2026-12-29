import { sameLetters } from './sameLetters.ts';

// Accents (Latin, Greek, Cyrillic), Hebrew points and Arabic vowel signs. Not the vowel signs of Hindi or Bengali:
// those are letters.
const MARKS = new RegExp(
  `[${[
    '\\u0300-\\u036f',
    '\\u0591-\\u05bd\\u05bf\\u05c1\\u05c2\\u05c4\\u05c5\\u05c7',
    '\\u064b-\\u065f\\u0670',
    '\\u20d0-\\u20f0',
  ].join('')}]`,
  'g',
);

// Letters of their own that people also write as others: on a keyboard without them, or by habit.
const WRITTEN_AS: Record<string, string> = {
  ı: 'i',
  ə: 'e',
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ى: 'ي',
  ة: 'ه',
};
const OWN_LETTERS = new RegExp(`[${Object.keys(WRITTEN_AS).join('')}]`, 'g');

// Nearly every word: only letters without marks, and digits. Those take a tenth of the time.
const SIMPLE = /^[a-z0-9а-ик-я]*$/i;

// Letters without case or accents, for searches: "e" finds "É", "ё" is found by "е", "istanbul" finds "İstanbul" in
// every language, and hiragana finds katakana. Korean syllables stay taken apart into their letters, so one only half
// written ("하") finds the whole ("한").
export const plainText = (text: string) => (SIMPLE.test(text)
  ? text.toLowerCase()
  : sameLetters(text).replace(MARKS, '').replace(OWN_LETTERS, letter => WRITTEN_AS[letter]));

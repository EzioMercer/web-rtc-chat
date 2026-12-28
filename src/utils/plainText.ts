// Accents (Latin, Greek, Cyrillic), Hebrew points, Arabic vowel signs and the stroke that only makes a word longer, and
// what isn't seen: joiners, soft hyphens, direction marks, which way an emoji is drawn. Not the vowel signs of Hindi or
// Bengali: those are letters.
const LEFT_OUT = new RegExp(
  `[${[
    '\\u0300-\\u036f',
    '\\u0591-\\u05bd\\u05bf\\u05c1\\u05c2\\u05c4\\u05c5\\u05c7',
    '\\u064b-\\u065f\\u0670',
    '\\u20d0-\\u20f0\\ufe00-\\ufe0f',
    '\\u0640\\u00ad\\u200b-\\u200f\\u2060\\ufeff',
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
  ς: 'σ',
  ى: 'ي',
  ی: 'ي',
  ک: 'ك',
  ة: 'ه',
};
const OWN_LETTERS = new RegExp(`[${Object.keys(WRITTEN_AS).join('')}]`, 'g');

const KATAKANA = /[\u30a1-\u30f6]/g;
const TO_HIRAGANA = 0x60;
// か with its mark is が, a letter of its own, not an accent.
const MARKED_KANA = /[\u3040-\u30ff][\u3099\u309a]/g;

// Letters without case or accents, for searches: "e" finds "É", "ё" is found by "е", "istanbul" finds "İstanbul" in
// every language, and hiragana finds katakana. Korean syllables stay taken apart into their letters, so one only half
// written ("하") finds the whole ("한").
export const plainText = (text: string) => text.normalize('NFKD')
  .replace(LEFT_OUT, '')
  .toLowerCase()
  .replace(OWN_LETTERS, letter => WRITTEN_AS[letter])
  .replace(KATAKANA, letter => String.fromCharCode(letter.charCodeAt(0) - TO_HIRAGANA))
  .replace(MARKED_KANA, letter => letter.normalize('NFC'));

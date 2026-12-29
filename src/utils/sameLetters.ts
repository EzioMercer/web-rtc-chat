// What isn't seen, or only makes a word longer: joiners, soft hyphens, direction marks, which way an emoji is drawn,
// the Arabic stroke.
const UNSEEN = new RegExp('[\\ufe00-\\ufe0f\\u0640\\u00ad\\u200b-\\u200f\\u2060\\ufeff]', 'g');

// The same letter in another shape: σ at the end of a word, Persian letters on an Arabic keyboard, and the dot that
// "İ" would keep in small letters.
const SHAPES: Record<string, string> = {
  i̇: 'i',
  ς: 'σ',
  ی: 'ي',
  ک: 'ك',
};
const SHAPED = new RegExp(Object.keys(SHAPES).join('|'), 'g');

const KATAKANA = /[\u30a1-\u30f6]/g;
const TO_HIRAGANA = 0x60;
// か with its mark is が, a letter of its own, not an accent.
const MARKED_KANA = /[\u3040-\u30ff][\u3099\u309a]/g;

// A text without what never makes another word of it: case, what isn't seen, another shape of a letter. Accents and
// letters of a language's own stay, each accent after its letter (see plainText for a text without them).
export const sameLetters = (text: string) => text.normalize('NFKD')
  .replace(UNSEEN, '')
  .toLowerCase()
  .replace(SHAPED, letter => SHAPES[letter])
  .replace(KATAKANA, letter => String.fromCharCode(letter.charCodeAt(0) - TO_HIRAGANA))
  .replace(MARKED_KANA, letter => letter.normalize('NFC'));

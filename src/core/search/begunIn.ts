import { letters } from '../../utils/letters.ts';
import { plainText } from '../../utils/plainText.ts';

// What belongs to the letter before it.
const GOES_ON = /[\p{M}\u00ad\u200b-\u200d\u2060\uff9e\uff9f]/u;

// How much of a word, as it is written in a text, a search for its beginning found: as many of its letters as make up
// `begun` (as it is searched, see plainText), each whole.
export const begunIn = (written: string, begun: string): number => {
  // Nearly always as long as what is searched: cutting a word into letters takes ten times longer.
  if (plainText(written.slice(0, begun.length)) === begun && !GOES_ON.test(written.charAt(begun.length))) {
    return begun.length;
  }

  let plain = '';
  let length = 0;

  for (const letter of letters(written)) {
    if (plain.startsWith(begun)) {
      break;
    }

    plain += plainText(letter);
    length += letter.length;
  }

  return length;
};

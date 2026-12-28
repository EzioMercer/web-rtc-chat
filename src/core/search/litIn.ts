import { askedWords } from './askedWords.ts';
import { begunIn } from './begunIn.ts';
import type { Span, Word } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// Where one piece of a search (see askedWords) stands in a text, by the text's words: of the last one, only as much as
// was typed.
const placesOf = (piece: string[], text: string, words: Word[]): Span[] => words.flatMap((first, i) => {
  const last = words[i + piece.length - 1];
  const fits = last !== undefined && piece.every((word, n) => (n === piece.length - 1
    ? words[i + n].word.startsWith(word)
    : words[i + n].word === word));

  if (!fits) {
    return [];
  }

  const begun = begunIn(text.slice(last.at, last.at + last.length), piece[piece.length - 1]);

  return [{ at: first.at, length: last.at + begun - first.at }];
});

// What of `text` a search for `typed` finds, in the order of the text, none overlapping. `all`: whether each
// piece of the search is there, so the text is found.
export const litIn = (text: string, typed: string): { spans: Span[]; all: boolean } => {
  const words = wordsIn(text);
  const asked = askedWords(typed);
  const places = asked.map(piece => placesOf(piece, text, words));
  const spans: Span[] = [];

  places.flat().sort((a, b) => a.at - b.at).forEach((span) => {
    const before = spans.at(-1);

    if (before && span.at < before.at + before.length) {
      before.length = Math.max(before.length, span.at + span.length - before.at);
    } else {
      spans.push({ ...span });
    }
  });

  return { spans, all: asked.length > 0 && places.every(list => list.length > 0) };
};

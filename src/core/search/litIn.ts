import { askedPieces } from './askedPieces.ts';
import { begunIn } from './begunIn.ts';
import { standsAt } from './standsAt.ts';
import type { Piece, Span, Word } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// Where one piece of a search stands in a text, by the text's words: of the last one, only as much as was typed.
const placesOf = (piece: Piece, text: string, words: Word[]): Span[] => words.flatMap((first, i) => {
  if (!standsAt(piece, words, i)) {
    return [];
  }

  const last = words[i + piece.words.length - 1];
  const begun = begunIn(text.slice(last.at, last.at + last.length), piece.words[piece.words.length - 1]);

  return [{ at: first.at, length: last.at + begun - first.at }];
});

// What of `text` a search for `typed` finds, in the order of the text, none overlapping. `all`: whether each
// piece of the search is there, so the text is found. `words`: the text's (see searchedIn).
export const litIn = (
  text: string,
  typed: string,
  words: Word[] = wordsIn(text),
): { spans: Span[]; all: boolean } => {
  const asked = askedPieces(typed);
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

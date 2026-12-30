import type { SpokenWord } from '../../../core/speech/types.ts';
import { placeAtPoint } from '../../../utils/placeAtPoint.ts';
import { rangeOf } from '../../../utils/rangeOf.ts';

// The word of a text (in `element`) under a point of the window; undefined: beside the words.
export const wordUnder = (element: Element, words: SpokenWord[], x: number, y: number): SpokenWord | undefined => {
  const place = placeAtPoint(element, x, y);

  // The place nearest to the point, before or after a letter: also of a point beside the words.
  return place === null
    ? undefined
    : words.filter(({ at, length }) => place >= at && place <= at + length)
        .find(({ at, length }) => [...rangeOf(element, at, length)?.getClientRects() ?? []]
          .some(({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom));
};

import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import type { Span } from '../../../core/search/types.ts';
import { litIn } from '../../../core/search/litIn.ts';
import type { Goal, Lit, ShownMessage } from './types.ts';

const spansOf = (text: string, { part, words = '' }: Goal): Span[] => {
  if (!part) {
    return litIn(text, words).spans;
  }

  return part.at !== undefined && fitsPart(text, part) ? [{ at: part.at, length: part.text.length }] : [];
};

// Which words of a message gone to stand out; undefined: none of them are there (any more, or what was found is a
// file's name), so all of it does.
export const litOf = (message: ShownMessage, gone: Goal | null): Lit | undefined => {
  const text = textOf(message);
  const spans = gone && text !== undefined ? spansOf(text, gone) : [];

  return spans.length ? { spans, stays: gone?.stays ?? false } : undefined;
};

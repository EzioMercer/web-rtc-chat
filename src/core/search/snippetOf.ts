import { SNIPPET_BEFORE, SNIPPET_LENGTH } from './config.ts';
import type { Span } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// The part of a text around the first place found in it, cut between words (or in one longer than all of it), with the
// places found in that part.
export const snippetOf = (text: string, spans: Span[]): { text: string; spans: Span[] } => {
  if (text.length <= SNIPPET_LENGTH) {
    return { text, spans };
  }

  const first = spans[0]?.at ?? 0;
  const near = Math.max(0, first - SNIPPET_BEFORE);
  // Only the words around it are looked at: a text can be very long.
  const words = wordsIn(text.slice(near, near + SNIPPET_LENGTH + SNIPPET_BEFORE));
  const from = near === 0 ? 0 : Math.min(first, near + (words.find(({ at }) => at > 0)?.at ?? 0));
  const last = words.findLast(({ at, length }) => near + at + length <= from + SNIPPET_LENGTH);
  const end = last ? near + last.at + last.length : 0;
  const to = Math.max(end > first ? end : from + SNIPPET_LENGTH, first + (spans[0]?.length ?? 0));
  const lead = from > 0 ? '…' : '';

  return {
    text: `${lead}${text.slice(from, to)}${to < text.length ? '…' : ''}`,
    spans: spans.filter(({ at, length }) => at + length <= to)
      .map(({ at, length }) => ({ at: at - from + lead.length, length })),
  };
};

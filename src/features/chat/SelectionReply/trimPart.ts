import type { ReplyPart } from '../../../core/chat/types.ts';

// The words from `start` to `end` of `text` (a message's text or caption), without the spaces and new lines at their
// ends, as a part a reply can answer; null when only those were chosen.
export const trimPart = (text: string, start: number, end: number): ReplyPart | null => {
  const chosen = text.slice(start, end);
  const words = chosen.trim();

  return words === '' ? null : { text: words, at: start + chosen.length - chosen.trimStart().length };
};

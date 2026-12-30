import { MAX_SOUND_MS, MAX_TEXT_CHARS } from './config.ts';
import { isMessageText } from './isMessageText.ts';
import type { ReplyPart } from './types.ts';

// The part of the answered message a reply from the other side answers (see ReplyPart): words as ours sends them
// (like a text, with no spaces or new lines at their ends) at a place inside the longest text, or with no place (the
// message was edited since); or a stretch of its sound, in whole ms. Anything else is dropped and the reply answers the
// whole message. Whether those words or that stretch are there is checked once it joins the chat (see linked).
export const parsePart = (value: unknown): ReplyPart | undefined => {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }

  const { text, at, from, to } = value as Record<string, unknown>;

  if (from !== undefined) {
    return Number.isSafeInteger(from) && Number.isSafeInteger(to) && (from as number) >= 0
      && (to as number) > (from as number) && (to as number) <= MAX_SOUND_MS
      ? { from: from as number, to: to as number }
      : undefined;
  }

  if (!isMessageText(text) || text !== text.trim()) {
    return undefined;
  }

  if (at === undefined) {
    return { text };
  }

  return typeof at === 'number' && Number.isSafeInteger(at) && at >= 0 && at + text.length <= MAX_TEXT_CHARS
    ? { text, at }
    : undefined;
};

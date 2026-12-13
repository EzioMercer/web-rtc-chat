import { MAX_TEXT_CHARS } from './config.ts';
import { isMessageText } from './isMessageText.ts';
import type { ReplyPart } from './types.ts';

// The part of the answered message a reply from the other side answers (see ReplyPart): words as ours sends them
// (like a text, with no spaces or new lines at their ends) at a place inside the longest text. Anything else is
// dropped and the reply answers the whole message. Whether those words are there is checked once it joins the chat
// (see fitsPart).
export const parsePart = (value: unknown): ReplyPart | undefined => {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }

  const { text, at } = value as Record<string, unknown>;

  return isMessageText(text) && text === text.trim() && typeof at === 'number' && Number.isSafeInteger(at) && at >= 0
    && at + text.length <= MAX_TEXT_CHARS
    ? { text, at }
    : undefined;
};

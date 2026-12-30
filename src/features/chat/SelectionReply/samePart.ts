import { isTimePart } from '../../../core/chat/isTimePart.ts';
import type { ReplyPart } from '../../../core/chat/types.ts';

// Whether two parts of a message are the same one.
export const samePart = (a: ReplyPart | undefined, b: ReplyPart | undefined): boolean => {
  if (!a || !b) {
    return a === b;
  }

  if (isTimePart(a)) {
    return isTimePart(b) && a.from === b.from && a.to === b.to;
  }

  return !isTimePart(b) && a.at === b.at && a.text === b.text;
};

import type { EditChange, ReplyPart } from './types.ts';

// Where the words a reply answers (see ReplyPart) are once their message was edited: a change before them (also one
// that ends right where they start) moves them by what it added minus what it cut; one after them (also one starting
// right where they end) leaves them; one inside them, or one they don't have a place for any more, leaves the reply
// without a place: its quote still shows the words, and a tap only goes to the message.
export const movePart = (part: ReplyPart, changes: EditChange[]): ReplyPart => {
  if (part.at === undefined) {
    return part;
  }

  const end = part.at + part.text.length;
  let shift = 0;

  for (const { at, cut, add } of changes) {
    if (at >= end) {
      break;
    }

    if (at + cut.length > part.at) {
      return { text: part.text };
    }

    shift += add.length - cut.length;
  }

  return { text: part.text, at: part.at + shift };
};

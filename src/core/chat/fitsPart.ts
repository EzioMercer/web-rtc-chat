import { SOUND_SLACK_MS } from './config.ts';
import { isTimePart } from './isTimePart.ts';
import { textOf } from './textOf.ts';
import type { Message, ReplyPart } from './types.ts';
import { MessageKind } from './types.ts';

// Whether `part` is a part of `message`. Of its words: exactly at their place in its text or caption, and not all of
// it (that is a reply to the whole message); words without a place (see ReplyPart) have none to check. Of its sound: a
// stretch inside a voice or round video message.
export const fitsPart = (message: Message, part: ReplyPart): boolean => {
  if (isTimePart(part)) {
    return message.kind === MessageKind.File && message.note !== undefined
      && part.to <= message.note.duration + SOUND_SLACK_MS;
  }

  const text = textOf(message);

  return text !== undefined && part.at !== undefined && part.text.length < text.length
    && text.startsWith(part.text, part.at);
};

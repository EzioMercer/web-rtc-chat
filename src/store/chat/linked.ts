import { editedOf } from '../../core/chat/editedOf.ts';
import { fitsPart } from '../../core/chat/fitsPart.ts';
import { isTimePart } from '../../core/chat/isTimePart.ts';
import { messageById } from '../../core/chat/messageById.ts';
import type { Message } from '../../core/chat/types.ts';
import { linkable } from './linkable.ts';

// A message about to join `list`: if it answers one, that one learns of it; if that one isn't here (deleted, or it
// never came), it joins as a normal message. A part of it answered stays only if those words are exactly there: a
// quote never shows words the message didn't have, and one that doesn't fit (or is all of it) answers the whole
// message. A reply to an earlier version of it (see ReplyLinks.version: they wrote it before an edit came) keeps its
// words without their place, as an edit that changed them leaves it (see ReplyPart); its place there means nothing now.
export const linked = <T extends Message>(list: Message[], message: T): T => {
  if (!linkable(message) || message.replyTo === undefined) {
    return message;
  }

  const original = messageById(list, message.replyTo);

  if (!linkable(original) || original.id === message.id) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { replyTo, part, version, ...rest } = message;

    return rest as T;
  }

  if (!original.replies?.includes(message.id)) {
    original.replies = [...(original.replies ?? []), message.id];
  }

  const { part } = message;

  if (!part) {
    return message;
  }

  if (!isTimePart(part) && (message.version ?? 0) < editedOf(original)) {
    return { ...message, part: { text: part.text } };
  }

  if (!fitsPart(original, part)) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { part: dropped, ...rest } = message;

    return rest as T;
  }

  return message;
};

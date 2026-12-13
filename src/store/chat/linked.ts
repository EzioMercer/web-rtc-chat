import { fitsPart } from '../../core/chat/fitsPart.ts';
import { messageById } from '../../core/chat/messageById.ts';
import { textOf } from '../../core/chat/textOf.ts';
import type { Message } from '../../core/chat/types.ts';
import { linkable } from './linkable.ts';

// A message about to join `list`: if it answers one, that one learns of it; if that one isn't here (deleted, or it
// never came), it joins as a normal message. A part of it answered stays only if those words are exactly there: a
// quote never shows words the message didn't have, and one that doesn't fit (or is all of it) answers the whole
// message.
export const linked = <T extends Message>(list: Message[], message: T): T => {
  if (!linkable(message) || message.replyTo === undefined) {
    return message;
  }

  const original = messageById(list, message.replyTo);

  if (!linkable(original) || original.id === message.id) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { replyTo, part, ...rest } = message;

    return rest as T;
  }

  if (!original.replies?.includes(message.id)) {
    original.replies = [...(original.replies ?? []), message.id];
  }

  if (message.part && !fitsPart(textOf(original), message.part)) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { part, ...rest } = message;

    return rest as T;
  }

  return message;
};

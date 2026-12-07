import { messageById } from '../../core/chat/messageById.ts';
import type { Message } from '../../core/chat/types.ts';
import { linkable } from './linkable.ts';

// A message about to join `list`: if it answers one, that one learns of it; if that one isn't here (deleted, or it
// never came), it joins as a normal message.
export const linked = <T extends Message>(list: Message[], message: T): T => {
  if (!linkable(message) || message.replyTo === undefined) {
    return message;
  }

  const original = messageById(list, message.replyTo);

  if (!linkable(original) || original.id === message.id) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { replyTo, ...rest } = message;

    return rest as T;
  }

  if (!original.replies?.includes(message.id)) {
    original.replies = [...(original.replies ?? []), message.id];
  }

  return message;
};

import type { Message } from '../../core/chat/types.ts';
import { linkable } from './linkable.ts';

// A message leaving `list`: its replies become normal messages (the copy of the part they answered and its edit number
// go too), and the one it answers forgets it.
export const unlink = (list: Message[], message: Message) => {
  if (!linkable(message)) {
    return;
  }

  const replies = new Set(message.replies);

  list.forEach((other) => {
    if (!linkable(other)) {
      return;
    }

    if (replies.has(other.id) && other.replyTo === message.id) {
      delete other.replyTo;
      delete other.part;
      delete other.version;
    }

    if (other.id === message.replyTo && other.replies) {
      other.replies = other.replies.filter(id => id !== message.id);

      if (!other.replies.length) {
        delete other.replies;
      }
    }
  });
};

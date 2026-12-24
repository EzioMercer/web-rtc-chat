import { countsAsUnread } from './countsAsUnread.ts';
import type { Chat } from '../../core/chat/types.ts';

// How many of a chat's messages are unread: theirs from the first unread one to the end. Counted from the end,
// where unread messages are, so a long chat costs only its unread part.
export const unreadCount = ({ messages, unread: { from } }: Pick<Chat, 'messages' | 'unread'>) => {
  if (from === undefined) {
    return 0;
  }

  let count = 0;

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];

    if (countsAsUnread(message)) {
      count += 1;
    }

    if (message.id === from) {
      return count;
    }
  }

  return 0;
};

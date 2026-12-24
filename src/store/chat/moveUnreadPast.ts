import type { Chat } from '../../core/chat/types.ts';
import { countsAsUnread } from './countsAsUnread.ts';

// Everything unread in a chat up to message `index` no longer is (that one was seen, or is going): what is unread
// starts at the next of theirs after it, if there is one.
export const moveUnreadPast = (chat: Chat, index: number) => {
  const next = chat.messages.slice(index + 1).find(countsAsUnread);

  if (next) {
    chat.unread.from = next.id;
  } else {
    delete chat.unread.from;
  }
};

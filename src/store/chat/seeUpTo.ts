import type { Chat } from '../../core/chat/types.ts';
import { countsAsUnread } from './countsAsUnread.ts';
import { moveUnreadPast } from './moveUnreadPast.ts';

// A chat's messages up to place `index` are seen: what is unread starts after it. With `tell`, their messages seen now
// are to be told (see Chat.telling). Nothing changes when they were seen already.
export const seeUpTo = (chat: Chat, index: number, tell: boolean) => {
  const { from } = chat.unread;
  const start = from === undefined ? -1 : chat.messages.findIndex(message => message.id === from);

  if (start < 0 || index < start) {
    return;
  }

  if (tell) {
    // Each only once: marked as unread again is only a dot, so what was seen never comes back here.
    chat.telling.push(...chat.messages.slice(start, index + 1).filter(countsAsUnread).map(message => message.id));
  }

  moveUnreadPast(chat, index);
};

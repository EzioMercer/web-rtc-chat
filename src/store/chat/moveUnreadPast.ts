import type { ChatState, Message } from '../../core/chat/types.ts';
import { countsAsUnread } from './countsAsUnread.ts';
import { dropIfRead } from './dropIfRead.ts';

// Message `index` of chat `key` is going: if it was the first unread one, the next of theirs is the first now.
export const moveUnreadPast = (state: ChatState, key: string, list: Message[], index: number) => {
  const unread = state.unread[key];

  if (unread?.from !== list[index]?.id) {
    return;
  }

  const next = list.slice(index + 1).find(countsAsUnread);

  if (next) {
    unread.from = next.id;
  } else {
    delete unread.from;
    dropIfRead(state, key);
  }
};

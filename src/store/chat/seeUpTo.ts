import type { ChatState } from '../../core/chat/types.ts';
import { countsAsUnread } from './countsAsUnread.ts';
import { dropIfRead } from './dropIfRead.ts';

// Chat `key`'s messages up to place `index` are seen: what is unread starts after it, and the newest of their messages
// up to there is the one to tell them about (see Seen.mine), if it is newer than what they were told. Nothing changes
// when they were seen already.
export const seeUpTo = (state: ChatState, key: string, index: number) => {
  const list = state.conversations[key] ?? [];
  const unread = state.unread[key];
  const start = unread?.from === undefined ? -1 : list.findIndex(message => message.id === unread.from);

  if (!unread || start < 0 || index < start) {
    return;
  }

  const next = list.slice(index + 1).find(countsAsUnread);
  const newest = list.slice(start, index + 1).findLast(countsAsUnread);

  if (next) {
    unread.from = next.id;
  } else {
    delete unread.from;
    dropIfRead(state, key);
  }

  if (newest) {
    (state.seen[key] ??= {}).mine = newest.id;
  }
};

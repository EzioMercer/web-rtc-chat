import type { ChatState } from '../../core/chat/types.ts';
import { countsAsUnread } from './countsAsUnread.ts';
import { dropIfRead } from './dropIfRead.ts';

// Chat `key`'s messages up to place `index` are seen: what is unread starts after it. With `tell`, their messages seen
// now are to be told (see ChatState.telling). Nothing changes when they were seen already.
export const seeUpTo = (state: ChatState, key: string, index: number, tell: boolean) => {
  const list = state.conversations[key] ?? [];
  const unread = state.unread[key];
  const start = unread?.from === undefined ? -1 : list.findIndex(message => message.id === unread.from);

  if (!unread || start < 0 || index < start) {
    return;
  }

  const next = list.slice(index + 1).find(countsAsUnread);
  const seen = list.slice(start, index + 1).filter(countsAsUnread);

  if (next) {
    unread.from = next.id;
  } else {
    delete unread.from;
    dropIfRead(state, key);
  }

  if (tell && seen.length) {
    // Each only once: marked as unread again is only a dot, so what was seen never comes back here.
    (state.telling[key] ??= []).push(...seen.map(message => message.id));
  }
};

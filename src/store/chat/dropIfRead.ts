import type { ChatState } from '../../core/chat/types.ts';

// A chat with nothing unread and no dot left loses its entry.
export const dropIfRead = (state: ChatState, key: string) => {
  const unread = state.unread[key];

  if (unread && unread.from === undefined && !unread.dot) {
    delete state.unread[key];
  }
};

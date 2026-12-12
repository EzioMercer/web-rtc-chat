import type { PayloadAction } from '@reduxjs/toolkit';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState } from '../../core/chat/types.ts';
import { dropIfRead } from './dropIfRead.ts';
import type { Keyed } from './Keyed.ts';

// What is unread in each chat (see Unread).
export const unreadReducers = {
  // Their message `id` came while its chat wasn't in view: unread from there on, unless an earlier one already is
  // (messages join at the end, so one that came before it).
  unreadArrived: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    const list = state.conversations[payload.key] ?? [];
    const unread = (state.unread[payload.key] ??= {});

    if (unread.from === undefined && messageIndex(list, payload.id) >= 0) {
      unread.from = payload.id;
    }
  },
  // Opened: no count and no dot.
  conversationRead: (state: ChatState, { payload }: PayloadAction<string>) => {
    delete state.unread[payload];
  },
  // Marked as read without opening: these chats lose their count and dot. One chat from its menu, or every unread
  // one at once.
  chatsRead: (state: ChatState, { payload }: PayloadAction<string[]>) => {
    for (const key of payload) {
      delete state.unread[key];
    }
  },
  // The open chat came into view again (the tab was hidden): what came meanwhile is seen. A dot stays: only
  // opening the chat or marking it as read takes it away.
  unreadSeen: (state: ChatState, { payload }: PayloadAction<string>) => {
    delete state.unread[payload]?.from;
    dropIfRead(state, payload);
  },
  // Marked as unread by hand: a dot, without a count.
  markedUnread: (state: ChatState, { payload }: PayloadAction<string>) => {
    (state.unread[payload] ??= {}).dot = true;
  },
};

import type { PayloadAction } from '@reduxjs/toolkit';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState } from '../../core/chat/types.ts';
import { dropIfRead } from './dropIfRead.ts';
import type { Keyed } from './Keyed.ts';
import { seeUpTo } from './seeUpTo.ts';

// What is unread in each chat (see Unread), and their messages seen, to be told (see ChatState.telling).
export const unreadReducers = {
  // Their message `id` came: unread from there on, unless an earlier one already is (messages join at the end, so
  // one that came before it). One that comes on screen at once is seen right after (see messagesSeen).
  unreadArrived: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    const list = state.conversations[payload.key] ?? [];
    const unread = (state.unread[payload.key] ??= {});

    if (unread.from === undefined && messageIndex(list, payload.id) >= 0) {
      unread.from = payload.id;
    }
  },
  // Opened: the dot goes. The count goes only as the messages come on screen (see messagesSeen).
  chatOpened: (state: ChatState, { payload }: PayloadAction<string>) => {
    delete state.unread[payload]?.dot;
    dropIfRead(state, payload);
  },
  // Message `id` has been on screen: it and every one before it are seen. `tell`: they are told.
  messagesSeen: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; tell: boolean }>>) => {
    seeUpTo(state, payload.key, messageIndex(state.conversations[payload.key], payload.id), payload.tell);
  },
  // Marked as read without opening: these chats lose their count and dot, and all their messages are seen. One chat
  // from its menu, or every unread one at once. `tell`: their contacts are told.
  chatsRead: (state: ChatState, { payload }: PayloadAction<{ keys: string[]; tell: boolean }>) => {
    for (const key of payload.keys) {
      seeUpTo(state, key, (state.conversations[key]?.length ?? 0) - 1, payload.tell);
      delete state.unread[key];
    }
  },
  // Marked as unread by hand: a dot, without a count.
  markedUnread: (state: ChatState, { payload }: PayloadAction<string>) => {
    (state.unread[payload] ??= {}).dot = true;
  },
};

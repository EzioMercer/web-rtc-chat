import type { PayloadAction } from '@reduxjs/toolkit';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState } from '../../core/chat/types.ts';
import { chatIn } from './chatIn.ts';
import type { Keyed } from './Keyed.ts';
import { seeUpTo } from './seeUpTo.ts';

// What is unread in each chat (see Unread), and their messages seen, to be told (see Chat.telling).
export const unreadReducers = {
  // Their message `id` came: unread from there on, unless an earlier one already is (messages join at the end, so
  // one that came before it). One that comes on screen at once is seen right after (see messagesSeen).
  unreadArrived: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    const chat = state[payload.key];

    if (chat && chat.unread.from === undefined && messageIndex(chat.messages, payload.id) >= 0) {
      chat.unread.from = payload.id;
    }
  },
  // Opened: the dot goes. The count goes only as the messages come on screen (see messagesSeen).
  chatOpened: (state: ChatState, { payload }: PayloadAction<string>) => {
    delete state[payload]?.unread.dot;
  },
  // Message `id` has been on screen: it and every one before it are seen. `tell`: they are told.
  messagesSeen: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; tell: boolean }>>) => {
    const chat = state[payload.key];

    if (chat) {
      seeUpTo(chat, messageIndex(chat.messages, payload.id), payload.tell);
    }
  },
  // Marked as read without opening: these chats lose their count and dot, and all their messages are seen. One chat
  // from its menu, or every unread one at once. `tell`: their contacts are told.
  chatsRead: (state: ChatState, { payload }: PayloadAction<{ keys: string[]; tell: boolean }>) => {
    payload.keys.map(key => state[key]).filter(Boolean).forEach((chat) => {
      seeUpTo(chat, chat.messages.length - 1, payload.tell);
      delete chat.unread.from;
      delete chat.unread.dot;
    });
  },
  // Marked as unread by hand: a dot, without a count.
  markedUnread: (state: ChatState, { payload }: PayloadAction<string>) => {
    chatIn(state, payload).unread.dot = true;
  },
};

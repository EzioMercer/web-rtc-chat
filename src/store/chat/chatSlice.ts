import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ChatState } from '../../core/chat/types.ts';
import { fileReducers } from './fileReducers.ts';
import { locationReducers } from './locationReducers.ts';
import { messageReducers } from './messageReducers.ts';
import { unreadReducers } from './unreadReducers.ts';

const initialState: ChatState = {
  conversations: {},
  unread: {},
  waiting: {},
};

// Each chat's messages, what is unread in it and what still waits (see ChatState). Every change to a message also
// puts it on or takes it off its chat's waiting list (see track).
const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    ...messageReducers,
    ...locationReducers,
    ...fileReducers,
    ...unreadReducers,
    // The saved chats, after unlocking or restoring a backup. Replaces what was in memory.
    historyLoaded: (state, { payload }: PayloadAction<ChatState>) => {
      state.conversations = payload.conversations;
      state.unread = payload.unread;
      state.waiting = payload.waiting;
    },
    conversationCleared: (state, { payload }: PayloadAction<string>) => {
      delete state.conversations[payload];
      delete state.unread[payload];
      delete state.waiting[payload];
    },
  },
});

export const {
  addNotice,
  peerTextReceived,
  messageQueued,
  messagesSent,
  connectionLost,
  messageDelivered,
  messageMovedToEnd,
  messagesExpired,
  locationAdded,
  peerLocationReceived,
  locationChanged,
  fileAdded,
  fileRestarted,
  fileWaiting,
  fileProgress,
  fileCompleted,
  fileFailed,
  messageDeleted,
  unreadArrived,
  conversationRead,
  chatsRead,
  unreadSeen,
  markedUnread,
  historyLoaded,
  conversationCleared,
} = chatSlice.actions;

export const chatReducer = chatSlice.reducer;

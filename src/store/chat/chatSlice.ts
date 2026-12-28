import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { chatOf } from '../../core/chat/chatOf.ts';
import { newChat } from '../../core/chat/newChat.ts';
import type { Chat, ChatState } from '../../core/chat/types.ts';
import { now } from '../../core/time/now.ts';
import { tellSeenChosen } from '../settings/settingsSlice.ts';
import type { Keyed } from './Keyed.ts';
import { chatIn } from './chatIn.ts';
import { changesDeliveredReducer } from './changesDeliveredReducer.ts';
import { editReducers } from './editReducers.ts';
import { fileReducers } from './fileReducers.ts';
import { locationReducers } from './locationReducers.ts';
import { markerLeft } from './markerLeft.ts';
import { messageReducers } from './messageReducers.ts';
import { pinReducers } from './pinReducers.ts';
import { reactionReducers } from './reactionReducers.ts';
import { seenReducers } from './seenReducers.ts';
import { timesSettledReducer } from './timesSettledReducer.ts';
import { unreadReducers } from './unreadReducers.ts';
import { waitingMessages } from './waitingMessages.ts';

const initialState: ChatState = {};

// Every chat (see Chat). Every change to a message also puts it on or takes it off its chat's waiting list (see track).
const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    ...messageReducers,
    ...editReducers,
    ...locationReducers,
    ...fileReducers,
    ...unreadReducers,
    ...pinReducers,
    ...reactionReducers,
    ...seenReducers,
    changesDelivered: changesDeliveredReducer,
    timesSettled: timesSettledReducer,
    // The saved chats, after unlocking or restoring a backup. Replaces what was in memory.
    historyLoaded: (_state, { payload }: PayloadAction<ChatState>) => payload,
    // More of a saved chat was read (see mergeRows): its loaded messages and gaps as they are now.
    messagesLoaded: (state, { payload }: PayloadAction<Keyed<Pick<Chat, 'messages' | 'gaps'>>>) => {
      const { key, messages, gaps } = payload;

      Object.assign(chatIn(state, key), { messages, gaps });
    },
    conversationCleared: (state, { payload }: PayloadAction<string>) => {
      delete state[payload];
    },
    // Delete chat: like conversationCleared, but what they must still hear of ours stays, as hidden markers (see
    // markerLeft), so it still goes. The pins and what was still to be told as seen go with the messages.
    conversationEmptied: (state, { payload }: PayloadAction<string>) => {
      const time = now();
      const kept = waitingMessages(chatOf(state, payload))
        .map(message => markerLeft(message, time))
        .filter(marker => marker !== null);

      if (kept.length) {
        state[payload] = { ...newChat(), messages: kept, waiting: kept.map(message => message.id) };
      } else {
        delete state[payload];
      }
    },
  },
  extraReducers: (builder) => {
    // Not telling any more: also not what was still to be told, even once it is on again.
    builder.addCase(tellSeenChosen, (state, { payload }) => {
      if (!payload) {
        Object.values(state).filter(chat => chat.telling.length).forEach((chat) => {
          chat.telling = [];
        });
      }
    });
  },
});

export const {
  addNotice,
  peerTextReceived,
  messageQueued,
  messagesSent,
  connectionLost,
  changesDelivered,
  messageEdited,
  messageMovedToEnd,
  messagesExpired,
  markersPassed,
  locationAdded,
  peerLocationReceived,
  locationChanged,
  fileAdded,
  peerFileWithdrawn,
  fileMade,
  fileMaking,
  fileOffered,
  fileOfferedAgain,
  fileRestarted,
  fileWaiting,
  fileProgress,
  fileCompleted,
  fileFailed,
  frameSeen,
  messageDeleted,
  unreadArrived,
  chatOpened,
  messagesSeen,
  chatsRead,
  markedUnread,
  peerSaw,
  messagePinned,
  messageUnpinned,
  peerPinned,
  messageReacted,
  peerReacted,
  historyLoaded,
  messagesLoaded,
  conversationCleared,
  conversationEmptied,
  timesSettled,
} = chatSlice.actions;

export const chatReducer = chatSlice.reducer;

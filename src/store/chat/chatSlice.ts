import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, type DeletedMessage, type Message, MessageKind } from '../../core/chat/types.ts';
import { tellSeenChosen } from '../settings/settingsSlice.ts';
import type { Keyed } from './Keyed.ts';
import { changesDeliveredReducer } from './changesDeliveredReducer.ts';
import { editReducers } from './editReducers.ts';
import { fileReducers } from './fileReducers.ts';
import { locationReducers } from './locationReducers.ts';
import { messageReducers } from './messageReducers.ts';
import { pinReducers } from './pinReducers.ts';
import { reactionReducers } from './reactionReducers.ts';
import { seenReducers } from './seenReducers.ts';
import { timesSettledReducer } from './timesSettledReducer.ts';
import { unreadReducers } from './unreadReducers.ts';

const initialState: ChatState = {
  conversations: {},
  unread: {},
  waiting: {},
  gaps: {},
  pins: {},
  telling: {},
};

// Each chat's messages and their reactions, what is unread in it, what still waits, what is pinned and which of
// their messages we still tell them we have seen (see ChatState).
// Every change to a message also puts it on or takes it off its chat's waiting list (see track).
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
    historyLoaded: (state, { payload }: PayloadAction<ChatState>) => {
      state.conversations = payload.conversations;
      state.unread = payload.unread;
      state.waiting = payload.waiting;
      state.gaps = payload.gaps;
      state.pins = payload.pins;
      state.telling = payload.telling;
    },
    // More of a saved chat was read (see mergeRows): its loaded messages and gaps as they are now.
    messagesLoaded: (state, { payload }: PayloadAction<Keyed<{ messages: Message[]; gaps: string[] }>>) => {
      state.conversations[payload.key] = payload.messages;

      if (payload.gaps.length) {
        state.gaps[payload.key] = payload.gaps;
      } else {
        delete state.gaps[payload.key];
      }
    },
    conversationCleared: (state, { payload }: PayloadAction<string>) => {
      delete state.conversations[payload];
      delete state.unread[payload];
      delete state.waiting[payload];
      delete state.gaps[payload];
      delete state.pins[payload];
      delete state.telling[payload];
    },
    // Delete chat: like conversationCleared, but our deletes for everyone they haven't confirmed stay (hidden markers,
    // see DeletedMessage.tell), so they still go. The pins and what was still to be told as seen go with the messages.
    conversationEmptied: (state, { payload }: PayloadAction<string>) => {
      const kept = (state.waiting[payload] ?? [])
        .map(id => messageById(state.conversations[payload], id))
        .filter((message): message is DeletedMessage => message?.kind === MessageKind.Deleted && Boolean(message.tell));

      delete state.unread[payload];
      delete state.gaps[payload];
      delete state.pins[payload];
      delete state.telling[payload];

      if (kept.length) {
        state.conversations[payload] = kept;
        state.waiting[payload] = kept.map(message => message.id);
      } else {
        delete state.conversations[payload];
        delete state.waiting[payload];
      }
    },
  },
  extraReducers: (builder) => {
    // Not telling any more: also not what was still to be told, even once it is on again.
    builder.addCase(tellSeenChosen, (state, { payload }) => {
      if (!payload) {
        state.telling = {};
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

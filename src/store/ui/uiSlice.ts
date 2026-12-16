import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Picking, Replying, UiState } from './types.ts';

const initialState: UiState = {
  selected: null,
  archiveOpen: false,
  replying: {},
  drafts: {},
  unreadLine: null,
  picking: null,
  chatPicking: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    conversationSelected: (state, { payload }: PayloadAction<string | null>) => {
      state.selected = payload;
    },
    archiveShown: (state, { payload }: PayloadAction<boolean>) => {
      state.archiveOpen = payload;
    },
    replyStarted: (state, { payload: { key, ...replying } }: PayloadAction<Replying & { key: string }>) => {
      state.replying[key] = replying;
    },
    replyEnded: (state, { payload }: PayloadAction<string>) => {
      delete state.replying[payload];
    },
    draftChanged: (state, { payload: { key, text } }: PayloadAction<{ key: string; text: string }>) => {
      if (text) {
        state.drafts[key] = text;
      } else {
        delete state.drafts[key];
      }
    },
    // A chat deleted, or its contact: what was being written in it goes with it.
    chatForgotten: (state, { payload }: PayloadAction<string>) => {
      delete state.replying[payload];
      delete state.drafts[payload];
    },
    unreadLineSet: (state, { payload }: PayloadAction<UiState['unreadLine']>) => {
      state.unreadLine = payload;
    },
    pickStarted: (state, { payload }: PayloadAction<Picking>) => {
      state.picking = payload;
      state.chatPicking = null;
    },
    // Ticks or unticks one message; unticking the last one ends the selection.
    pickToggled: (state, { payload: { key, id } }: PayloadAction<{ key: string; id: string }>) => {
      if (state.picking?.key !== key) {
        state.picking = { key, ids: [id] };
        state.chatPicking = null;

        return;
      }

      const ids = state.picking.ids.includes(id)
        ? state.picking.ids.filter(other => other !== id)
        : [...state.picking.ids, id];

      state.picking = ids.length ? { key, ids } : null;
    },
    pickEnded: (state) => {
      state.picking = null;
    },
    // Ticks or unticks one chat, starting the selection with it if none was on; unticking the last one ends it.
    chatPickToggled: (state, { payload }: PayloadAction<string>) => {
      const ids = state.chatPicking ?? [];
      const next = ids.includes(payload) ? ids.filter(id => id !== payload) : [...ids, payload];

      state.chatPicking = next.length ? next : null;
      state.picking = null;
    },
    chatPickEnded: (state) => {
      state.chatPicking = null;
    },
  },
});

export const {
  conversationSelected,
  archiveShown,
  replyStarted,
  replyEnded,
  draftChanged,
  chatForgotten,
  unreadLineSet,
  pickStarted,
  pickToggled,
  pickEnded,
  chatPickToggled,
  chatPickEnded,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;

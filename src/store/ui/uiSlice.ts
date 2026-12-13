import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Replying, UiState } from './types.ts';

const initialState: UiState = {
  selected: null,
  archiveOpen: false,
  replying: {},
  unreadLine: null,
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
    unreadLineSet: (state, { payload }: PayloadAction<UiState['unreadLine']>) => {
      state.unreadLine = payload;
    },
  },
});

export const { conversationSelected, archiveShown, replyStarted, replyEnded, unreadLineSet } = uiSlice.actions;

export const uiReducer = uiSlice.reducer;

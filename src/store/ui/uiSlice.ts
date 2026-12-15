import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Picking, Replying, UiState } from './types.ts';

const initialState: UiState = {
  selected: null,
  archiveOpen: false,
  replying: {},
  unreadLine: null,
  picking: null,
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
    pickStarted: (state, { payload }: PayloadAction<Picking>) => {
      state.picking = payload;
    },
    // Ticks or unticks one message; unticking the last one ends the selection.
    pickToggled: (state, { payload: { key, id } }: PayloadAction<{ key: string; id: string }>) => {
      if (state.picking?.key !== key) {
        state.picking = { key, ids: [id] };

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
  },
});

export const {
  conversationSelected,
  archiveShown,
  replyStarted,
  replyEnded,
  unreadLineSet,
  pickStarted,
  pickToggled,
  pickEnded,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;

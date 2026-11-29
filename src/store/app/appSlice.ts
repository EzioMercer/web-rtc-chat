import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProtectionMode, StoredMode } from '../../core/identity/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import { ENGLISH } from '../../core/i18n/languageFiles.ts';
import { type AppState, AppPhase } from './types.ts';

const initialState: AppState = {
  phase: AppPhase.Loading,
  mode: null,
  lockedMode: null,
  busy: false,
  error: null,
  paused: false,
  online: navigator.onLine,
  chosenLanguage: null,
  language: ENGLISH,
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    otherTabFound: (state) => {
      state.phase = AppPhase.OtherTab;
    },
    setupNeeded: (state) => {
      state.phase = AppPhase.Setup;
      state.busy = false;
    },
    lockedFound: (state, { payload }: PayloadAction<StoredMode>) => {
      state.phase = AppPhase.Locked;
      state.lockedMode = payload;
      state.busy = false;
    },
    unlocked: (state, { payload }: PayloadAction<ProtectionMode>) => {
      state.phase = AppPhase.Ready;
      state.mode = payload;
      state.busy = false;
      state.error = null;
    },
    busyStarted: (state) => {
      state.busy = true;
      state.error = null;
    },
    failed: (state, { payload }: PayloadAction<TextRef | null>) => {
      state.busy = false;
      state.error = payload;
    },
    errorCleared: (state) => {
      state.error = null;
    },
    pausedChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.paused = payload;
    },
    onlineChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.online = payload;
    },
    languageChanged: (state, { payload }: PayloadAction<{ chosen: string | null; shown: string }>) => {
      state.chosenLanguage = payload.chosen;
      state.language = payload.shown;
    },
  },
});

export const {
  otherTabFound,
  setupNeeded,
  lockedFound,
  unlocked,
  busyStarted,
  failed,
  errorCleared,
  pausedChanged,
  onlineChanged,
  languageChanged,
} = appSlice.actions;

export const appReducer = appSlice.reducer;

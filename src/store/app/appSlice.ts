import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProtectionMode, StoredMode } from '../../core/identity/types.ts';
import type { Failure } from '../../core/failure/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import { ENGLISH } from '../../core/i18n/languageFiles.ts';
import { type AppState, AppPhase } from './types.ts';

const initialState: AppState = {
  phase: AppPhase.Loading,
  failure: null,
  mode: null,
  lockedMode: null,
  busy: false,
  error: null,
  paused: false,
  online: navigator.onLine,
  chosenLanguage: null,
  language: ENGLISH,
  languages: [],
  languageLoading: null,
  languageFailed: null,
  filesMoving: null,
  clockOff: null,
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    otherTabFound: (state) => {
      state.phase = AppPhase.OtherTab;
    },
    startFailed: (state, { payload }: PayloadAction<Failure>) => {
      state.phase = AppPhase.Failed;
      state.failure = payload;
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
    filesMovingChanged: (state, { payload }: PayloadAction<AppState['filesMoving']>) => {
      state.filesMoving = payload;
    },
    pausedChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.paused = payload;
    },
    clockChecked: (state, { payload }: PayloadAction<number | null>) => {
      state.clockOff = payload;
    },
    onlineChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.online = payload;
    },
    languageChanged: (state, { payload }: PayloadAction<{ chosen: string | null; shown: string }>) => {
      state.chosenLanguage = payload.chosen;
      state.language = payload.shown;
    },
    languagesChanged: (state, { payload }: PayloadAction<string[]>) => {
      state.languages = payload;
    },
    languageLoading: (state, { payload }: PayloadAction<string | null>) => {
      state.languageLoading = payload;

      if (payload) {
        state.languageFailed = null;
      }
    },
    languageFailed: (state, { payload }: PayloadAction<string | null>) => {
      state.languageFailed = payload;
    },
  },
});

export const {
  otherTabFound,
  clockChecked,
  startFailed,
  setupNeeded,
  lockedFound,
  unlocked,
  busyStarted,
  failed,
  errorCleared,
  filesMovingChanged,
  pausedChanged,
  onlineChanged,
  languageChanged,
  languagesChanged,
  languageLoading,
  languageFailed,
} = appSlice.actions;

export const appReducer = appSlice.reducer;

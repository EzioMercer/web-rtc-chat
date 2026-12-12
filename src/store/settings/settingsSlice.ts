import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_SETTINGS } from '../../core/settings/config.ts';
import type { EchoGuardSetting, Formats, MapChoice, SettingsState } from '../../core/settings/types.ts';

const settingsSlice = createSlice({
  name: 'settings',
  initialState: DEFAULT_SETTINGS,
  reducers: {
    settingsLoaded: (_state, { payload }: PayloadAction<SettingsState>) => payload,
    echoGuardChosen: (state, { payload }: PayloadAction<EchoGuardSetting>) => {
      state.echoGuard = payload;
    },
    formatsChosen: (state, { payload }: PayloadAction<Partial<Formats>>) => {
      state.formats = { ...state.formats, ...payload };
    },
    mapChosen: (state, { payload }: PayloadAction<MapChoice>) => {
      state.map = payload;
    },
    skipKnownFilesChosen: (state, { payload }: PayloadAction<boolean>) => {
      state.skipKnownFiles = payload;
    },
  },
});

export const {
  settingsLoaded,
  echoGuardChosen,
  formatsChosen,
  mapChosen,
  skipKnownFilesChosen,
} = settingsSlice.actions;

export const settingsReducer = settingsSlice.reducer;

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_FORMATS } from '../../core/format/config.ts';
import { EchoGuardSetting, type Formats, type MapChoice, type SettingsState } from './types.ts';

export const DEFAULT_SETTINGS: SettingsState = {
  echoGuard: EchoGuardSetting.Auto,
  formats: DEFAULT_FORMATS,
  map: null,
};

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
  },
});

export const { settingsLoaded, echoGuardChosen, formatsChosen, mapChosen } = settingsSlice.actions;

export const settingsReducer = settingsSlice.reducer;

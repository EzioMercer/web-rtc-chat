import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_THEME } from '../../core/theme/config.ts';
import { Look, Motion } from '../../core/theme/types.ts';
import type { ThemeState } from './types.ts';

const initialState: ThemeState = { ...DEFAULT_THEME, look: Look.Light, motion: Motion.On };

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    themeShown: (_state, { payload }: PayloadAction<ThemeState>) => payload,
  },
});

export const { themeShown } = themeSlice.actions;

export const themeReducer = themeSlice.reducer;

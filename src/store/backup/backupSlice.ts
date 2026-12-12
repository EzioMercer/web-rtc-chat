import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { BackupState } from './types.ts';
import type { PlainKey } from '../../core/i18n/types.ts';

const initialState: BackupState = {
  running: false,
  title: 'backup.making',
  note: 'progress.note',
  done: 0,
  total: 0,
  startedAt: 0,
};

const backupSlice = createSlice({
  name: 'backup',
  initialState,
  reducers: {
    backupStarted: (_state, { payload }: PayloadAction<{ title: PlainKey; total: number; note?: PlainKey }>) => ({
      running: true,
      title: payload.title,
      note: payload.note ?? 'progress.note',
      done: 0,
      total: payload.total,
      startedAt: performance.now(),
    }),
    backupProgress: (state, { payload }: PayloadAction<number>) => {
      state.done = payload;
    },
    backupSized: (state, { payload }: PayloadAction<number>) => {
      state.total = payload;
    },
    backupEnded: () => initialState,
  },
});

export const { backupStarted, backupProgress, backupSized, backupEnded } = backupSlice.actions;

export const backupReducer = backupSlice.reducer;

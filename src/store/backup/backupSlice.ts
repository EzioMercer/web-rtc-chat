import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PlainKey } from '../../core/i18n/types.ts';
import type { JobKind } from './JobKind.ts';
import type { BackupResult, BackupState } from './types.ts';

const initialState: BackupState = {
  cover: null,
  job: null,
  result: null,
  missing: [],
  awaited: {},
};

const backupSlice = createSlice({
  name: 'backup',
  initialState,
  reducers: {
    coverStarted: (state, { payload }: PayloadAction<{ title: PlainKey; total: number; note?: PlainKey }>) => {
      state.cover = {
        title: payload.title,
        note: payload.note ?? 'progress.note',
        done: 0,
        total: payload.total,
        startedAt: performance.now(),
      };
      state.result = null;
    },
    coverSized: (state, { payload }: PayloadAction<number>) => {
      if (state.cover) {
        state.cover.total = payload;
      }
    },
    coverProgress: (state, { payload }: PayloadAction<number>) => {
      if (state.cover) {
        state.cover.done = payload;
      }
    },
    coverEnded: (state) => {
      state.cover = null;
    },
    // `total`: 0 while it isn't known yet.
    jobStarted: (state, { payload }: PayloadAction<{ kind: JobKind; total: number }>) => {
      state.job = { ...payload, done: 0 };
      state.result = null;
    },
    jobProgress: (state, { payload }: PayloadAction<number>) => {
      if (state.job) {
        state.job.done = payload;
      }
    },
    // `payload`: what its notice says; null: nothing.
    jobEnded: (state, { payload }: PayloadAction<BackupResult | null>) => {
      state.job = null;
      state.result = payload;
    },
    resultClosed: (state) => {
      state.result = null;
    },
    restoresChanged: (state, { payload }: PayloadAction<Pick<BackupState, 'missing' | 'awaited'>>) => {
      state.missing = payload.missing;
      state.awaited = payload.awaited;
    },
  },
});

export const {
  coverStarted,
  coverSized,
  coverProgress,
  coverEnded,
  jobStarted,
  jobProgress,
  jobEnded,
  resultClosed,
  restoresChanged,
} = backupSlice.actions;

export const backupReducer = backupSlice.reducer;

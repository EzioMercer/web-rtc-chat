import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ModelList } from '../../core/speech/types.ts';
import type { NoteRef, SpeechState, SpeechTrouble, SpeechWork } from './types.ts';

const initialState: SpeechState = {
  here: null,
  list: null,
  downloads: {},
  work: {},
  trouble: {},
  asked: null,
  choosing: null,
  paused: false,
  changes: 0,
};

const speechSlice = createSlice({
  name: 'speech',
  initialState,
  reducers: {
    modelsRead: (state, { payload }: PayloadAction<{ here: Record<string, number>; list: ModelList | null }>) => {
      Object.assign(state, payload);
    },
    // `part` null: it is here, or won't come.
    downloadMoved: (state, { payload: { name, part } }: PayloadAction<{ name: string; part: number | null }>) => {
      if (part === null) {
        delete state.downloads[name];
      } else {
        state.downloads[name] = part;
      }
    },
    // What is done for a message's text; null: nothing any more. What was wrong before is over.
    workMoved: (state, { payload: { key, work } }: PayloadAction<{ key: string; work: SpeechWork | null }>) => {
      delete state.trouble[key];

      if (work) {
        state.work[key] = work;
      } else {
        delete state.work[key];
      }
    },
    speechFailed: (state, { payload: { key, trouble } }: PayloadAction<{ key: string; trouble: SpeechTrouble }>) => {
      delete state.work[key];
      state.trouble[key] = trouble;
    },
    downloadAsked: (state, { payload }: PayloadAction<NoteRef | null>) => {
      state.asked = payload;
    },
    languageAsked: (state, { payload }: PayloadAction<NoteRef | null>) => {
      state.choosing = payload;
    },
    writingPaused: (state, { payload }: PayloadAction<boolean>) => {
      state.paused = payload;
    },
    textsChanged: (state) => {
      state.changes += 1;
    },
  },
});

export const {
  modelsRead,
  downloadMoved,
  workMoved,
  speechFailed,
  downloadAsked,
  languageAsked,
  writingPaused,
  textsChanged,
} = speechSlice.actions;

export const speechReducer = speechSlice.reducer;

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ModelList } from '../../core/speech/types.ts';
import { memoryFileKey } from '../../core/history/memoryFileKey.ts';
import { speechWritten } from '../chat/chatSlice.ts';
import type { CaptionsState, NoteRef, SpeechState, SpeechTrouble, SpeechWork } from './types.ts';

const initialState: SpeechState = {
  here: null,
  list: null,
  downloads: {},
  work: {},
  trouble: {},
  captions: {},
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
    // Turned on, or their text has grown.
    captionsShown: (state, { payload: { key, captions } }: PayloadAction<{ key: string; captions: CaptionsState }>) => {
      state.captions[key] = captions;
    },
    // More of a text that is being written; turned off meanwhile, it isn't shown.
    captionsGrown: (state, { payload: { key, captions } }: PayloadAction<{ key: string; captions: CaptionsState }>) => {
      if (key in state.captions) {
        state.captions[key] = captions;
      }
    },
    captionsHidden: (state, { payload: key }: PayloadAction<string>) => {
      delete state.captions[key];
      delete state.trouble[key];
      delete state.work[key];
    },
    // The texts of all of them were deleted.
    captionsCleared: (state) => {
      Object.keys(state.captions).forEach((key) => {
        delete state.work[key];
        delete state.trouble[key];
      });
      state.captions = {};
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
  extraReducers: builder => builder
    // The text of a message whose captions are on is there, or was taken away.
    .addCase(speechWritten, (state, { payload: { files, speech } }) => {
      files.map(({ chat, id }) => memoryFileKey(chat, id)).filter(key => key in state.captions).forEach((key) => {
        if (speech) {
          state.captions[key] = { speech };
        } else {
          delete state.captions[key];
        }
      });
    }),
});

export const {
  modelsRead,
  downloadMoved,
  workMoved,
  speechFailed,
  captionsShown,
  captionsGrown,
  captionsHidden,
  captionsCleared,
  downloadAsked,
  languageAsked,
  writingPaused,
  textsChanged,
} = speechSlice.actions;

export const speechReducer = speechSlice.reducer;

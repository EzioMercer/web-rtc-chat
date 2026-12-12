import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { SessionRoute } from '../../core/webrtc/SessionRoute.ts';
import type { SessionsState, SessionStatus } from './types.ts';
import { ENGLISH } from '../../core/i18n/languageFiles.ts';
import { translate } from '../../core/i18n/translate.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import { now } from '../../core/time/now.ts';

const initialState: SessionsState = {
  status: {},
  detail: {},
  log: {},
  route: {},
};

const LOG_LIMIT = 40;

const time = () => new Date(now()).toTimeString().slice(0, 8);

const sessionsSlice = createSlice({
  name: 'sessions',
  initialState,
  reducers: {
    sessionStatusChanged: (state, { payload }: PayloadAction<{ key: string; status: SessionStatus }>) => {
      state.status[payload.key] = payload.status;
    },
    // What the bar under the chat's header says; the connection log gets it in English (it is for bug reports).
    sessionDetail: (state, { payload }: PayloadAction<{ key: string; detail: TextRef | null }>) => {
      const { key, detail } = payload;

      state.detail[key] = detail;

      if (detail) {
        const text = translate(ENGLISH, detail.key, detail.values);

        state.log[key] = [...(state.log[key] ?? []), `${time()} ${text}`].slice(-LOG_LIMIT);
      }
    },
    sessionRouteChanged: (state, { payload }: PayloadAction<{ key: string; route: SessionRoute }>) => {
      state.route[payload.key] = payload.route;
    },
    sessionLogged: (state, { payload }: PayloadAction<{ key: string; text: string }>) => {
      state.log[payload.key] = [...(state.log[payload.key] ?? []), `${time()} ${payload.text}`].slice(-LOG_LIMIT);
    },
  },
});

export const { sessionStatusChanged, sessionDetail, sessionLogged, sessionRouteChanged } = sessionsSlice.actions;

export const sessionsReducer = sessionsSlice.reducer;

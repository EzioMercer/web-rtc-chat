import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_SETTINGS } from '../../core/settings/config.ts';
import type {
  EchoGuardSetting,
  Formats,
  MapChoice,
  NotificationSettings,
  SettingsState,
} from '../../core/settings/types.ts';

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
    pauseUnseenVideoChosen: (state, { payload }: PayloadAction<boolean>) => {
      state.pauseUnseenVideo = payload;
    },
    // Whoever isn't told any more isn't told of what was still waiting either (see setEveryoneMay).
    tellSeenChosen: (state, { payload }: PayloadAction<boolean>) => {
      state.tellSeen = payload;
    },
    letDeleteChosen: (state, { payload }: PayloadAction<boolean>) => {
      state.letDelete = payload;
    },
    notificationsChosen: (state, { payload }: PayloadAction<Partial<NotificationSettings>>) => {
      state.notifications = { ...state.notifications, ...payload };
    },
    sendSmallerChosen: (state, { payload }: PayloadAction<boolean>) => {
      state.sendSmaller = payload;
    },
  },
});

export const {
  settingsLoaded,
  echoGuardChosen,
  formatsChosen,
  mapChosen,
  skipKnownFilesChosen,
  pauseUnseenVideoChosen,
  tellSeenChosen,
  letDeleteChosen,
  notificationsChosen,
  sendSmallerChosen,
} = settingsSlice.actions;

export const settingsReducer = settingsSlice.reducer;

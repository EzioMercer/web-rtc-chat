import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { conversationSelected } from '../ui/uiSlice.ts';
import { type CallState, CallStatus, EchoPromptState } from './types.ts';

const initialState: CallState = {
  key: null,
  status: CallStatus.Idle,
  video: false,
  mic: true,
  cam: false,
  rearCamera: false,
  remoteMic: true,
  remoteCam: false,
  screen: false,
  remoteScreen: false,
  watching: true,
  smallClosed: false,
  floating: false,
  remoteStreamVersion: 0,
  localStreamVersion: 0,
  echoGuard: false,
  echoPrompt: EchoPromptState.None,
};

const callSlice = createSlice({
  name: 'call',
  initialState,
  reducers: {
    callStarted: (
      state,
      { payload }: PayloadAction<{
        key: string;
        status: CallStatus.Outgoing | CallStatus.Incoming;
        video: boolean;
        echoGuard: boolean;
      }>,
    ) => ({
      ...initialState,
      remoteStreamVersion: state.remoteStreamVersion,
      key: payload.key,
      status: payload.status,
      video: payload.video,
      cam: payload.video,
      remoteCam: payload.video,
      echoGuard: payload.echoGuard,
    }),
    callActive: (state) => {
      state.status = CallStatus.Active;
    },
    answeredWithAudioOnly: (state) => {
      state.cam = false;
    },
    callEnded: state => ({ ...initialState, remoteStreamVersion: state.remoteStreamVersion }),
    micToggled: (state) => {
      state.mic = !state.mic;
    },
    camToggled: (state) => {
      state.cam = !state.cam;
    },
    // We turned our camera on in a call that had none, or switched to another camera.
    cameraChanged: (state, { payload }: PayloadAction<{ rear: boolean }>) => {
      state.cam = true;
      state.rearCamera = payload.rear;
      state.localStreamVersion += 1;
    },
    remoteMediaChanged: (state, { payload }: PayloadAction<{ mic: boolean; cam: boolean; screen: boolean }>) => {
      state.remoteMic = payload.mic;
      state.remoteCam = payload.cam;
      state.remoteScreen = payload.screen;
    },
    watchingTold: (state, { payload }: PayloadAction<boolean>) => {
      state.watching = payload;
    },
    smallVideoClosed: (state) => {
      state.smallClosed = true;
    },
    floatingChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.floating = payload;
    },
    screenChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.screen = payload;
    },
    echoGuardToggled: (state) => {
      state.echoGuard = !state.echoGuard;
    },
    // They hear an echo of themselves: ask once per call, and only while our echo guard is off.
    echoReported: (state) => {
      if (state.status === CallStatus.Active && !state.echoGuard && state.echoPrompt === EchoPromptState.None) {
        state.echoPrompt = EchoPromptState.Open;
      }
    },
    echoPromptAnswered: (state, { payload }: PayloadAction<boolean>) => {
      state.echoPrompt = EchoPromptState.Done;
      state.echoGuard = state.echoGuard || payload;
    },
    remoteStreamChanged: (state) => {
      state.remoteStreamVersion += 1;
    },
  },
  extraReducers: (builder) => {
    // The call's own chat is open again: leaving it shows the small video once more.
    builder.addCase(conversationSelected, (state, { payload }) => {
      if (payload === state.key) {
        state.smallClosed = false;
      }
    });
  },
});

export const {
  callStarted,
  callActive,
  answeredWithAudioOnly,
  callEnded,
  micToggled,
  camToggled,
  cameraChanged,
  remoteMediaChanged,
  remoteStreamChanged,
  screenChanged,
  floatingChanged,
  smallVideoClosed,
  watchingTold,
  echoGuardToggled,
  echoReported,
  echoPromptAnswered,
} = callSlice.actions;

export const callReducer = callSlice.reducer;

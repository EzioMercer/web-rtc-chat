import { media } from './state.ts';

// What we show of ourselves in a call: our screen while we share it, else our camera and microphone.
export const localCallStream = (screen: boolean): MediaStream | null => (
  screen ? media.screen?.stream ?? null : media.localStream
);

import { floating } from './state.ts';

// The <video> that goes into the floating window where nothing else can (FloatKind.Video); null: none.
export const setFloatingVideo = (video: HTMLVideoElement | null) => {
  floating.video = video;
};

import {
  SMALLER_LEAST_SAVING,
  SMALLER_SOUND_RATE,
  SMALLER_VIDEO_FPS,
  SMALLER_VIDEO_LEAST_RATE,
  SMALLER_VIDEO_RATE,
  SMALLER_VIDEO_RATE_PX,
  SMALLER_VIDEO_SIDE,
} from '../config.ts';
import type { VideoFacts, VideoPlan } from './types.ts';

// Encoders take only even sizes.
const even = (pixels: number) => Math.max(2, Math.round(pixels / 2) * 2);

// How a video of `size` bytes is made smaller; null: too little would be saved, so it is sent as it is.
export const planVideo = ({ frame, seconds, fps }: VideoFacts, size: number): VideoPlan | null => {
  const scale = Math.min(1, SMALLER_VIDEO_SIDE / Math.min(frame.width, frame.height));
  const small = { width: even(frame.width * scale), height: even(frame.height * scale) };
  const rate = Math.round(Math.max(
    SMALLER_VIDEO_LEAST_RATE,
    SMALLER_VIDEO_RATE * small.width * small.height / SMALLER_VIDEO_RATE_PX,
  ));
  const bytes = Math.round(seconds * (rate + SMALLER_SOUND_RATE) / 8);
  // Every second, third… picture is kept.
  const every = Math.round(fps / SMALLER_VIDEO_FPS);

  return bytes <= size * (1 - SMALLER_LEAST_SAVING)
    ? { frame: small, rate, bytes, ...(every > 1 ? { fps: fps / every } : {}) }
    : null;
};

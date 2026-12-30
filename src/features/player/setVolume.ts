import { soundLevel } from './soundLevel.ts';

// Makes it as loud as asked (0 to 1), also when it was muted; at 0 it is.
export const setVolume = (media: HTMLMediaElement, level: number) => {
  const volume = Math.min(1, Math.max(0, level));

  media.muted = volume === 0;

  // Muted, it keeps how loud it was, for when it is heard again.
  if (volume > 0) {
    media.volume = volume;
    soundLevel.chosen = volume;
  }
};

import { durationOf } from './durationOf.ts';

// Goes to a moment in it (seconds), never outside of it.
export const jumpTo = (media: HTMLMediaElement, seconds: number) => {
  media.currentTime = Math.min(durationOf(media), Math.max(0, seconds));
};

import { JUMP_PART, JUMP_SECONDS } from './config.ts';
import { durationOf } from './durationOf.ts';
import { jumpTo } from './jumpTo.ts';

// An arrow key's jump: one step on (1) or back (-1).
export const jumpBy = (media: HTMLMediaElement, steps: number) => {
  jumpTo(media, media.currentTime + steps * Math.min(JUMP_SECONDS, durationOf(media) * JUMP_PART));
};

import { onDemand } from '../loading/onDemand.ts';

// What reads a video's or sound file's sound (openSound.ts), with the library that opens such files: only for captions.
export const filmSound = onDemand(() => import('./openSound.ts'));

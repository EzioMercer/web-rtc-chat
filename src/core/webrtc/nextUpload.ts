import { MAX_UPLOADS, SMALL_UPLOAD } from './config.ts';

const isSmall = (size: number) => size <= SMALL_UPLOAD;

// Which of the files waiting to be sent goes next, by their sizes: the first one, but while a big one is on its way
// only small ones join it, so they aren't stuck behind it. -1: none now.
export const nextUpload = (waiting: number[], sending: number[]): number => {
  if (sending.length >= MAX_UPLOADS) {
    return -1;
  }

  return sending.every(isSmall) ? Math.min(0, waiting.length - 1) : waiting.findIndex(isSmall);
};

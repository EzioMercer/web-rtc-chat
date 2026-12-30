import type { FileRef } from './contentArrivals.ts';

let listener: ((file: FileRef) => void) | null = null;

// Told whenever a message is tied to saved content: a file of ours was chosen or forwarded, or one arrived
// (theirs, or from a backup).
// Nobody listens unless speech is written out here (see watchSpeech).
export const contentAttached = {
  listen: (heard: (file: FileRef) => void) => {
    listener = heard;
  },
  tell: (file: FileRef) => listener?.(file),
};

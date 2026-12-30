import { tellWorkers } from './tellWorkers.ts';

// Tells the worker (public/sw.js) whether voice messages are written out on this device: it keeps the speech engine's
// files (also through app updates) only then, and drops them otherwise.
export const keepSpeechFiles = (on: boolean) => {
  tellWorkers({ speech: on }).catch(() => undefined);
};

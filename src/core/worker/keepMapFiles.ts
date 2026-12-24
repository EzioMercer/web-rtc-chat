import { tellWorkers } from './tellWorkers.ts';

// Tells the worker (public/sw.js) whether the real map is on: it keeps the map engine's files (also through app
// updates) only then, and drops them otherwise.
export const keepMapFiles = (on: boolean) => {
  tellWorkers({ map: on }).catch(() => undefined);
};

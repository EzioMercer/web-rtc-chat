import { tellWorkers } from './tellWorkers.ts';

// Tells the worker (public/sw.js) which languages are on this device: it keeps exactly their files, also through app
// updates (a new version's files are downloaded for them), and drops the others.
export const keepLanguages = (codes: string[]) => {
  tellWorkers({ languages: codes }).catch(() => undefined);
};

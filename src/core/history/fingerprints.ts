import { fileStore } from '../storage/fileStore.ts';

// Kept as the work itself, not only its result: a file is saved and sent at the same time, and both need it.
const known = new WeakMap<Blob, Promise<string>>();

// Files' fingerprints (see fileOps), worked out once per file object: a file sent, then saved, is read once for it.
export const fingerprints = {
  of: (file: Blob): Promise<string> => {
    const cached = known.get(file);

    if (cached) {
      return cached;
    }

    const work = fileStore.fingerprint(file);

    known.set(file, work);
    // One that failed is tried again the next time it is asked for.
    work.catch(() => known.delete(file));

    return work;
  },
};

import { fileStore } from '../storage/fileStore.ts';

const known = new WeakMap<Blob, string>();

// Files' fingerprints (see fileOps), worked out once per file object: a file sent, then saved, is read once for it.
export const fingerprints = {
  of: async (file: Blob): Promise<string> => {
    const cached = known.get(file);

    if (cached) {
      return cached;
    }

    const hash = await fileStore.fingerprint(file);

    known.set(file, hash);

    return hash;
  },
  // A fingerprint already worked out from the bytes (a file checked as it arrived).
  remember: (file: Blob, hash: string) => {
    known.set(file, hash);
  },
};

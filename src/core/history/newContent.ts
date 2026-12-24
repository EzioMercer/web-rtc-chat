import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';

// The ids of content being written that no row names yet: a file still arriving, being saved or restored. The clean-up
// of leftovers runs while the app is used (see removeLostContent) and leaves them alone. Memory only: what a closed
// tab was still writing is a leftover for the next one.
const ids = new Set<string>();

export const newContent = {
  // A new random id for content about to be written.
  id: (): string => {
    const id = bytesToB64(randomBytes(12));

    ids.add(id);

    return id;
  },
  has: (id: string) => ids.has(id),
  // Its row is saved.
  settled: (id: string) => {
    ids.delete(id);
  },
};

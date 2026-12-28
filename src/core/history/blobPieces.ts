import { FILE_CHUNK } from './config.ts';
import type { Pieces } from './types.ts';

// A file in memory, or the user's own on the disk: read a piece at a time too, as the browser need not have it all.
export const blobPieces = (blob: Blob): Pieces => ({
  size: blob.size,
  read: async n => new Uint8Array(await blob.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer()),
});

import type { BlobRow } from '../storage/engineTypes.ts';
import { fileIndex } from './fileIndex.ts';

// Saved content with this fingerprint and size, if this device has it.
export const savedAs = (hash: string, size: number): BlobRow | undefined => [...fileIndex.blobs.values()]
  .find(row => row.hash === hash && row.size === size);

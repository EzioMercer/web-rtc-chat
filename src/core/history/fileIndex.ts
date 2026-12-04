import type { BlobRow } from '../storage/engineTypes.ts';

// Which saved content each file message has, and what is known of it, as loaded (see loadHistory) and kept up to
// date as files are saved and deleted. Memory only.
export const fileIndex = {
  // memoryFileKey(chat, message) -> blob id.
  byMessage: new Map<string, string>(),
  blobs: new Map<string, BlobRow>(),
};

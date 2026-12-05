import { fileIndex } from './fileIndex.ts';
import { fingerprints } from './fingerprints.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// The fingerprint of message `id`'s file in `chat`: its saved content's, or worked out from `file`.
export const fileFingerprint = (chat: string, id: string, file: Blob): Promise<string> => {
  const blob = fileIndex.byMessage.get(memoryFileKey(chat, id));
  const row = blob === undefined ? undefined : fileIndex.blobs.get(blob);

  return row && row.size === file.size ? Promise.resolve(row.hash) : fingerprints.of(file);
};

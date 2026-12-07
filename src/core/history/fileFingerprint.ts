import { fileIndex } from './fileIndex.ts';
import { fingerprints } from './fingerprints.ts';

// The fingerprint of message `id`'s file in `chat`: its saved content's, or worked out from `file`.
export const fileFingerprint = (chat: string, id: string, file: Blob): Promise<string> => {
  const row = fileIndex.of(chat, id);

  return row && row.size === file.size ? Promise.resolve(row.hash) : fingerprints.of(file);
};

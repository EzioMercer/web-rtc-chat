import { fileIndex } from './fileIndex.ts';
import { fingerprints } from './fingerprints.ts';
import { loadFileBlob } from './loadFileBlob.ts';

// The fingerprint of a message's file: its saved content's, or worked out from what is in memory.
export const fileFingerprint = async (
  chat: string,
  file: { id: string; size: number; mime: string },
): Promise<string> => {
  const row = fileIndex.of(chat, file.id);

  return row?.size === file.size ? row.hash : fingerprints.of(await loadFileBlob(chat, file));
};

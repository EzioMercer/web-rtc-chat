import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { attachContent } from './attachContent.ts';
import { fileWrites } from './fileWrites.ts';
import { fingerprints } from './fingerprints.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { fileIndex } from './fileIndex.ts';

// The content is kept once per device: a file whose fingerprint (see fileOps) and size match saved content only
// points to it. Otherwise it is saved first, under a new random id, and then the row that names it and ties it to
// the message: a tab closed before that leaves content no row names, removed at the next unlock (see loadHistory).
const write = async (chat: string, id: string, file: Blob) => {
  const hash = await fingerprints.of(file);
  const known = fileIndex.find(hash, file.size);

  if (!isSaving()) {
    return;
  }

  if (known) {
    await attachContent(chat, id, known, false);

    return;
  }

  const blob = bytesToB64(randomBytes(12));
  const count = await fileStore.write(blob, file);
  // The same content saved meanwhile (another message, a restore): that copy is kept.
  const meanwhile = fileIndex.find(hash, file.size);

  if (!isSaving() || meanwhile) {
    await fileStore.remove([blob]);

    if (meanwhile && isSaving()) {
      await attachContent(chat, id, meanwhile, false);
    }

    return;
  }

  await attachContent(chat, id, { id: blob, size: file.size, count, hash }, true);
};

// Saves a file's content, encrypted piece by piece, one file at a time. Resolves when it is written.
export const saveFileBytes = (chat: string, id: string, file: Blob): Promise<void> => {
  if (!isSaving() || !historyState.loaded) {
    return Promise.resolve();
  }

  return fileWrites(() => write(chat, id, file));
};

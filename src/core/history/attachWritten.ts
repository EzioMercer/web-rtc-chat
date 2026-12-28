import type { BlobRow } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { attachContent } from './attachContent.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { fileIndex } from './fileIndex.ts';

// Ties content saved piece by piece (see createPieceWriter: a received file's, a video's made smaller) to its message.
// The same content saved meanwhile (another message, a restore) is kept instead, and this copy removed. Resolves false
// when nothing is saved any more (the identity went temporary or was deleted): then the copy is removed too.
export const attachWritten = (chat: string, id: string, row: BlobRow): Promise<boolean> => fileWrites(async () => {
  const saving = isSaving() && historyState.loaded;
  const known = saving ? fileIndex.find(row.hash, row.size) : undefined;

  if (!saving || known) {
    await fileStore.remove([row.id]);
  }

  if (saving) {
    await attachContent(chat, id, known ?? row, !known);
  }

  return saving;
});

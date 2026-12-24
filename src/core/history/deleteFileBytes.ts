import { data } from '../storage/data.ts';
import { fileStore } from '../storage/fileStore.ts';
import { detachFiles } from './detachFiles.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';

// Deletes a file's saved content (its message was deleted), once a save of it still running is done. If the tab
// closes first, what is left belongs to no message and is removed after the next unlock (see removeLostContent).
export const deleteFileBytes = (chat: string, id: string): Promise<void> => fileWrites(async () => {
  if (!isSaving() || !historyState.loaded) {
    return;
  }

  const files = detachFiles(chat, [id]);

  if (files.changes.length) {
    await data.write(files.changes);
    await fileStore.remove(files.freed);
  }
});

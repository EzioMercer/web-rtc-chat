import { data } from '../storage/data.ts';
import { detachFiles } from './detachFiles.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { removeContent } from './removeContent.ts';

// Deletes a file's saved content (its message was deleted), once a save of it still running is done. If the tab
// closes first, what is left belongs to no message and is removed after the next unlock (see removeLostContent).
export const deleteFileBytes = (chat: string, id: string): Promise<void> => fileWrites(async () => {
  // Also where nothing is saved: one still to come from a backup (see restores) isn't wanted any more.
  const files = detachFiles(chat, [id]);

  if (files.changes.length && isSaving() && historyState.loaded) {
    await data.write(files.changes);
    await removeContent(files.freed);
  }
});

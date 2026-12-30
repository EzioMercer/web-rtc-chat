import { data } from '../storage/data.ts';
import { fileStore } from '../storage/fileStore.ts';
import { modelContents } from '../speech/modelContents.ts';
import { fileWrites } from './fileWrites.ts';
import { heldContent } from './heldContent.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { newContent } from './newContent.ts';

// Deletes saved content no row names: left when the tab closed while it was written or deleted, what a restore
// replaced, or files deleted while a backup still read them (see heldContent). Runs after the app shows, in the queue
// of the files being saved and deleted (see fileWrites), so none of them is halfway: a file has its row by then, or is
// still arriving and left alone (see newContent).
export const removeLostContent = (): Promise<void> => fileWrites(async () => {
  if (!isSaving() || !historyState.loaded) {
    return;
  }

  // In this order: content whose row is written meanwhile isn't in the list of owners, or has its row.
  const owners = await fileStore.owners();
  const named = new Set([...(await data.blobs()).map(({ id }) => id), ...await modelContents()]);

  await fileStore.remove(owners.filter(id => !named.has(id) && !newContent.has(id) && !heldContent.has(id)));
});

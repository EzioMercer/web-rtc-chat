import { data } from '../storage/data.ts';
import { type BlobRow, ChangeType } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { contentArrivals } from './contentArrivals.ts';
import { contentAttached } from './contentAttached.ts';
import { fileIndex } from './fileIndex.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { newContent } from './newContent.ts';
import { takeAwaited } from './takeAwaited.ts';

// Content of a backup being restored, saved as it was read (see createContentWriter): the messages waiting for it get
// it in one write, so a closed tab leaves each file either whole or still to come. Theirs were all deleted meanwhile,
// or the same content was saved some other way: this copy goes.
export const attachRestored = (row: BlobRow): Promise<void> => fileWrites(async () => {
  const known = fileIndex.find(row.hash, row.size);
  const wanted = isSaving() && historyState.loaded ? takeAwaited(known ?? row) : null;

  if (wanted?.files.length) {
    try {
      await data.write([
        ...(known ? [] : [{ type: ChangeType.PutBlob, blob: row } as const]),
        ...wanted.changes,
      ]);
    } catch (err) {
      wanted.undo();
      await fileStore.remove([row.id]).catch(() => undefined);

      throw err;
    }

    newContent.settled(row.id);
    contentArrivals.tell(wanted.files);
    wanted.files.forEach(contentAttached.tell);
  }

  if (known || !wanted?.files.length) {
    await fileStore.remove([row.id]);
  }
});

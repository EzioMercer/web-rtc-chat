import { data } from '../storage/data.ts';
import { type BlobRow, ChangeType } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// Ties a message to saved content (`fresh`: its row is new), in memory at once, so nothing deletes the content
// meanwhile, then in storage. Content the message had before and no other message uses goes after.
export const attachContent = async (chat: string, id: string, row: BlobRow, fresh: boolean) => {
  // Saved again (a file chosen again under the same message): the old content goes.
  const old = detachFiles(chat, [id]);

  fileIndex.blobs.set(row.id, row);
  fileIndex.byMessage.set(memoryFileKey(chat, id), row.id);
  await data.write([
    ...old.changes.filter(change => change.type !== ChangeType.DeleteBlob || change.id !== row.id),
    ...(fresh ? [{ type: ChangeType.PutBlob, blob: row } as const] : []),
    { type: ChangeType.Attach, attachment: { chat, message: id, blob: row.id } },
  ]);
  await fileStore.remove(old.freed.filter(blob => blob !== row.id));
};

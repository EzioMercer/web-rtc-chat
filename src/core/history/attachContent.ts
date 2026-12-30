import { data } from '../storage/data.ts';
import { type BlobRow, ChangeType } from '../storage/engineTypes.ts';
import { contentArrivals } from './contentArrivals.ts';
import { contentAttached } from './contentAttached.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { newContent } from './newContent.ts';
import { removeContent } from './removeContent.ts';
import { takeAwaited } from './takeAwaited.ts';

// Ties a message to saved content (`fresh`: its row is new), in memory at once, so nothing deletes the content
// meanwhile, then in storage. Content the message had before and no other message uses goes after. New content that
// other messages still wait for from a backup is theirs too (see takeAwaited).
export const attachContent = async (chat: string, id: string, row: BlobRow, fresh: boolean) => {
  // Saved again (a file chosen again under the same message): the old content goes.
  const awaited = fileIndex.isAwaited(chat, id);
  const old = detachFiles(chat, [id]);

  fileIndex.attach(chat, id, row);

  const waiting = takeAwaited(row);

  // Written or not, the message is tied to it here; the others go on waiting if it wasn't.
  await data.write([
    ...old.changes.filter(change => change.type !== ChangeType.DeleteBlob || change.id !== row.id),
    ...(fresh ? [{ type: ChangeType.PutBlob, blob: row } as const] : []),
    { type: ChangeType.Attach, attachment: { chat, message: id, blob: row.id } },
    ...waiting.changes,
  ]).catch((err: unknown) => {
    waiting.undo();

    throw err;
  });
  newContent.settled(row.id);
  contentArrivals.tell([...(awaited ? [{ chat, id }] : []), ...waiting.files]);
  [{ chat, id }, ...waiting.files].forEach(contentAttached.tell);
  await removeContent(old.freed.filter(blob => blob !== row.id));
};

import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { data } from '../storage/data.ts';
import { type BlobRow, ChangeType } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// Saved content with this fingerprint and size, if this device has it.
const savedAs = (hash: string, size: number) => [...fileIndex.blobs.values()]
  .find(row => row.hash === hash && row.size === size);

// Ties the message to the content, in memory at once (so nothing deletes the content meanwhile), then in storage.
// Content the message had before and no other message uses goes after.
const attach = async (chat: string, id: string, row: BlobRow, fresh: boolean) => {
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

// The content is kept once per device: a file whose fingerprint (see fileOps) and size match saved content only
// points to it. Otherwise it is saved first, under a new random id, and then the row that names it and ties it to
// the message: a tab closed before that leaves content no row names, removed at the next unlock (see loadHistory).
const write = async (chat: string, id: string, file: Blob) => {
  const hash = await fileStore.fingerprint(file);
  const known = savedAs(hash, file.size);

  if (!isSaving()) {
    return;
  }

  if (known) {
    await attach(chat, id, known, false);

    return;
  }

  const blob = bytesToB64(randomBytes(12));
  const count = await fileStore.write(blob, file);
  // The same content saved meanwhile (another message, a restore): that copy is kept.
  const meanwhile = savedAs(hash, file.size);

  if (!isSaving() || meanwhile) {
    await fileStore.remove([blob]);

    if (meanwhile && isSaving()) {
      await attach(chat, id, meanwhile, false);
    }

    return;
  }

  await attach(chat, id, { id: blob, size: file.size, count, hash }, true);
};

// Saves a file's content, encrypted piece by piece, one file at a time. Resolves when it is written.
export const saveFileBytes = (chat: string, id: string, file: Blob): Promise<void> => {
  if (!isSaving() || !historyState.loaded) {
    return Promise.resolve();
  }

  return fileWrites(() => write(chat, id, file));
};

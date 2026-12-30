import { type BlobRow, type Change, ChangeType } from '../storage/engineTypes.ts';
import type { FileRef } from './contentArrivals.ts';
import { fileIndex } from './fileIndex.ts';

// Content `row` is here (saved, its row written with these changes): every message whose file is the same content but
// was still to come from a backup points to it now. `undo` puts it back when the changes couldn't be written.
export const takeAwaited = (row: BlobRow): { changes: Change[]; files: FileRef[]; undo: () => void } => {
  const changes: Change[] = [];
  const taken = fileIndex.awaiting(row.hash, row.size).map(blob => ({
    row: { ...row, id: blob },
    files: fileIndex.usersOf(blob),
  }));

  const point = (files: FileRef[], to: BlobRow, toCome: boolean) => files.forEach(({ chat, id }) => {
    fileIndex.detach(chat, id);
    fileIndex.attach(chat, id, to, toCome);
  });

  taken.forEach(({ row: before, files }) => {
    point(files, row, false);
    // It came with the text, before the bytes (see saveText). First, so the messages are found by it all along.
    changes.push({ type: ChangeType.CopySpeech, from: before.id, to: row.id });
    files.forEach(({ chat, id }) => changes.push({
      type: ChangeType.Attach,
      attachment: { chat, message: id, blob: row.id },
    }));
    changes.push({ type: ChangeType.DeleteBlob, id: before.id });
  });

  return {
    changes,
    files: taken.flatMap(({ files }) => files),
    undo: () => taken.forEach(({ row: before, files }) => point(files, before, true)),
  };
};

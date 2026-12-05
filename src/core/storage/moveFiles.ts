import type { BlobRow } from './engineTypes.ts';
import { fileStore } from './fileStore.ts';
import { StoreKind } from './StoreKind.ts';

// Copies the files' content from IndexedDB to their files in SQLite's file storage, one piece at a time, after the
// rows moved (see data.move). Until a piece is copied it is read from IndexedDB, so every file opens meanwhile. Each
// piece waits until nothing else is asked of the files: new files are saved first, in their new place. What an
// earlier try copied is skipped (pieces never change: a changed file is new content), and content removed meanwhile
// isn't copied (see fileOps). Reports progress as bytes `done` of `total`; stops when `stopped` says so.
export const moveFiles = async (
  blobs: BlobRow[],
  onProgress: (done: number, total: number) => void,
  stopped: () => boolean,
) => {
  const left: { shape: { blob: string; size: number; count: number }; first: number }[] = [];

  for (const { id: blob, size, count } of blobs) {
    const shape = { blob, size, count };
    const first = await fileStore.have(shape, StoreKind.Sqlite);

    if (first < count) {
      left.push({ shape, first });
    }
  }

  const pieceSize = ({ size, count }: { size: number; count: number }) => size / Math.max(1, count);

  const total = left.reduce((sum, { shape, first }) => sum + (shape.count - first) * pieceSize(shape), 0);
  let done = 0;

  onProgress(done, total);

  for (const { shape, first } of left) {
    for (let n = first; n < shape.count; n += 1) {
      await fileStore.idle();

      if (stopped()) {
        return;
      }

      await fileStore.copy(shape, n);
      done += pieceSize(shape);
      onProgress(Math.min(done, total), total);
    }
  }
};

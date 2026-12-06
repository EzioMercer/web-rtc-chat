import { MOVE_PIECES } from './config.ts';
import type { BlobRow } from './engineTypes.ts';
import { fileStore } from './fileStore.ts';
import { StoreKind } from './StoreKind.ts';

// Moves the files' content from IndexedDB to their files in SQLite's file storage, MOVE_PIECES at a time, after the
// rows moved (see data.move): each batch is written there, then deleted from IndexedDB, so the files don't take twice
// the room. Until a piece is moved it is read from IndexedDB, so every file opens meanwhile. New files are saved
// alongside, straight in their new place: the move only shares the disk with them, and a file comes no faster than
// the network brings it. What an earlier try moved is skipped (pieces never change: a changed file is new content),
// and content removed meanwhile isn't copied (see fileOps). Reports progress as bytes `done` of `total`; stops when
// `stopped` says so.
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
    for (let n = first; n < shape.count; n += MOVE_PIECES) {
      if (stopped()) {
        return;
      }

      const count = Math.min(MOVE_PIECES, shape.count - n);

      await fileStore.copy(shape, n, count);
      done += count * pieceSize(shape);
      onProgress(Math.min(done, total), total);
    }
  }
};

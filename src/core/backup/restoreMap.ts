import { mapStore } from '../map/mapStore.ts';
import { AppError } from '../i18n/AppError.ts';
import { DAMAGED } from './config.ts';
import type { MapPieceRecord } from './types.ts';

// Puts the pieces of a backup's saved map into this device's map, each as it comes: the newer of the two is kept.
// A temporary identity's map isn't filled (see mapStore.adopt).
export const restoreMap = () => {
  let current: { piece: MapPieceRecord; parts: Uint8Array<ArrayBuffer>[]; size: number } | null = null;

  return {
    build: async (build: string | undefined) => {
      if (build !== undefined && !await mapStore.build()) {
        await mapStore.noteBuild(build);
      }
    },
    start: (piece: MapPieceRecord) => {
      current = { piece, parts: [], size: 0 };
    },
    add: (bytes: Uint8Array<ArrayBuffer>) => {
      if (!current || current.size + bytes.length > current.piece.size) {
        throw new AppError(DAMAGED);
      }

      current.parts.push(bytes);
      current.size += bytes.length;
    },
    // The piece begun last is whole.
    finish: async () => {
      const done = current;

      current = null;

      if (!done) {
        return;
      }

      if (done.size !== done.piece.size) {
        throw new AppError(DAMAGED);
      }

      const { name, build, seen, size, keep } = done.piece;
      const bytes = new Uint8Array(await new Blob(done.parts).arrayBuffer());

      await mapStore.adopt(name, { build, seen, size, ...(keep ? { keep } : {}) }, bytes);
    },
  };
};

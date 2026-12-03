import { WORLD_MAX_ZOOM } from './config.ts';
import { loadPiece } from './loadPiece.ts';
import { mapStore } from './mapStore.ts';
import { pieceName } from './pieceName.ts';
import type { WorldProgress } from './WorldProgress.ts';

// Every piece of the world's first levels (WORLD_MAX_ZOOM).
const worldPieces = () => Array.from({ length: WORLD_MAX_ZOOM + 1 }, (_, z) => z).flatMap(z => (
  Array.from({ length: 4 ** z }, (_, i) => ({ z, x: i % 2 ** z, y: Math.floor(i / 2 ** z) }))
));

// How much of the world's first levels is saved.
export const worldSaved = async (): Promise<WorldProgress> => {
  const saved = await mapStore.all();
  const pieces = worldPieces().map(({ z, x, y }) => saved[pieceName(z, x, y)]).filter(piece => piece !== undefined);

  return {
    part: pieces.length / worldPieces().length,
    bytes: pieces.reduce((sum, piece) => sum + piece.size, 0),
  };
};

// Downloads the world's first levels, those not saved yet: an interrupted download goes on from where it stopped.
// Tells how far it got after each piece; throws when one fails (offline, say), to be tried again later.
export const downloadWorld = async (
  onProgress: (progress: WorldProgress) => void,
  signal: AbortSignal,
): Promise<void> => {
  const saved = await mapStore.all();
  const pieces = worldPieces();
  const missing = pieces.filter(({ z, x, y }) => !saved[pieceName(z, x, y)]);
  let { bytes } = await worldSaved();
  let count = pieces.length - missing.length;

  await Promise.all(missing.map(async ({ z, x, y }) => {
    signal.throwIfAborted();
    await loadPiece(z, x, y, signal, true);

    const size = (await mapStore.find(pieceName(z, x, y)))?.size ?? 0;

    count += 1;
    bytes += size;
    onProgress({ part: count / pieces.length, bytes });
  }));
};

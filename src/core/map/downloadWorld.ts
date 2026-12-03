import { WORLD_MAX_ZOOM } from './config.ts';
import { loadPiece } from './loadPiece.ts';
import { mapStore } from './mapStore.ts';
import { pieceName } from './pieceName.ts';

// Every piece of the world's first levels (WORLD_MAX_ZOOM).
const worldPieces = () => Array.from({ length: WORLD_MAX_ZOOM + 1 }, (_, z) => z).flatMap(z => (
  Array.from({ length: 4 ** z }, (_, i) => ({ z, x: i % 2 ** z, y: Math.floor(i / 2 ** z) }))
));

// How much of the world's first levels is saved, from 0 to 1.
export const worldSaved = async (): Promise<number> => {
  const saved = await mapStore.all();
  const pieces = worldPieces();

  return pieces.filter(({ z, x, y }) => saved[pieceName(z, x, y)]).length / pieces.length;
};

// Downloads the world's first levels, those not saved yet: an interrupted download goes on from where it stopped.
// Tells how far it got after each piece; throws when one fails (offline, say), to be tried again later.
export const downloadWorld = async (onProgress: (done: number) => void, signal: AbortSignal): Promise<void> => {
  const saved = await mapStore.all();
  const pieces = worldPieces();
  const missing = pieces.filter(({ z, x, y }) => !saved[pieceName(z, x, y)]);
  let count = pieces.length - missing.length;

  await Promise.all(missing.map(async ({ z, x, y }) => {
    signal.throwIfAborted();
    await loadPiece(z, x, y, signal, true);
    count += 1;
    onProgress(count / pieces.length);
  }));
};

import { WORLD_MAX_ZOOM } from './config.ts';
import { mapNetwork } from './mapNetwork.ts';
import { mapStore } from './mapStore.ts';
import { pieceName } from './pieceName.ts';

type Piece = { bytes: Uint8Array<ArrayBuffer>; build: string };

// Pieces being read or downloaded. A second ask for one waits for the same answer; the download stops only when
// everyone who asked no longer needs it (the map moved on before it came).
const loading = new Map<string, { promise: Promise<Piece>; stop: AbortController; waiting: number }>();

// Downloads a piece from the current map build and saves it (the world's first levels for good).
export const downloadPiece = async (
  z: number,
  x: number,
  y: number,
  signal?: AbortSignal,
  later = false,
): Promise<Piece> => {
  const piece = await mapNetwork.piece(z, x, y, signal, later);

  await mapStore.write(pieceName(z, x, y), piece.bytes, piece.build, z <= WORLD_MAX_ZOOM);

  return piece;
};

// A piece of the map: the saved one, else downloaded and saved. A saved piece is never downloaded again, unless a
// screen needs the map renewed (see keepScreenOneDate). `later`: only getting it ready (see mapNetwork.piece).
export const loadPiece = (z: number, x: number, y: number, signal?: AbortSignal, later = false): Promise<Piece> => {
  const name = pieceName(z, x, y);
  let entry = loading.get(name);

  if (!entry) {
    const stop = new AbortController();
    const promise = mapStore.read(name)
      .then(saved => saved ?? downloadPiece(z, x, y, stop.signal, later))
      .finally(() => loading.delete(name));

    entry = { promise, stop, waiting: 0 };
    loading.set(name, entry);
  }

  const current = entry;

  current.waiting += 1;

  if (!signal) {
    return current.promise;
  }

  return new Promise<Piece>((resolve, reject) => {
    const leave = () => {
      current.waiting -= 1;

      if (current.waiting === 0) {
        current.stop.abort();
      }

      reject(signal.reason as Error);
    };

    if (signal.aborted) {
      leave();

      return;
    }

    signal.addEventListener('abort', leave, { once: true });
    current.promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', leave));
  });
};

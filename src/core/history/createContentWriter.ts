import { FILE_CHUNK } from './config.ts';
import type { ContentSink } from './ContentSink.ts';
import { createPieceWriter } from './createPieceWriter.ts';

// Takes the bytes of a content of a known size (a received file, unzipped, or one of a backup) as they arrive, in
// order, and cuts them into pieces to save, keep or only check (see ContentSink, createPieceWriter). More bytes than
// announced throw at once; fewer, at `finish`.
export const createContentWriter = (size: number, sink: ContentSink, type: string) => {
  const { add: addPiece, finish, ...writer } = createPieceWriter(sink, type);
  const count = Math.ceil(size / FILE_CHUNK);

  // Empty after the last piece: the size check stops any byte from coming after it.
  const pieceOf = (n: number) => new Uint8Array(Math.max(0, Math.min(FILE_CHUNK, size - n * FILE_CHUNK)));

  let n = 0;
  let piece = pieceOf(0);
  let filled = 0;
  let total = 0;

  return {
    ...writer,
    add: (bytes: Uint8Array<ArrayBuffer>) => {
      total += bytes.length;

      if (total > size) {
        throw new Error('More than its size');
      }

      for (let at = 0; at < bytes.length;) {
        const take = Math.min(bytes.length - at, piece.length - filled);

        piece.set(bytes.subarray(at, at + take), filled);
        filled += take;
        at += take;

        if (filled === piece.length) {
          addPiece(n, piece, n === count - 1);
          n += 1;
          piece = pieceOf(n);
          filled = 0;
        }
      }
    },
    // Once every byte was added: its fingerprint, and the content saved or kept.
    finish: async () => {
      if (total !== size) {
        throw new Error('Less than its size');
      }

      return finish();
    },
  };
};

import { FILE_CHUNK } from '../history/config.ts';
import type { Pieces } from '../history/types.ts';

// Any bytes of a file that is read piece by piece. The piece read last stays: a film's sound lies in it in many small
// parts, between its pictures.
export const readBytes = (file: Pieces) => {
  let last: { n: number; bytes: Promise<Uint8Array<ArrayBuffer>> } | null = null;

  const piece = (n: number) => {
    if (last?.n !== n) {
      last = { n, bytes: file.read(n) };
    }

    return last.bytes;
  };

  return async (start: number, end: number): Promise<Uint8Array> => {
    const all = new Uint8Array(end - start);

    for (let at = start; at < end;) {
      const n = Math.floor(at / FILE_CHUNK);
      const bytes = await piece(n);
      const part = bytes.subarray(at - n * FILE_CHUNK, end - n * FILE_CHUNK);

      if (!part.length) {
        throw new Error('The file is shorter than it should be');
      }

      all.set(part, at - start);
      at += part.length;
    }

    return all;
  };
};

import { FILE_CHUNK } from '../../history/config.ts';

type Give = (n: number, piece: Uint8Array<ArrayBuffer>, last: boolean) => Promise<void>;

// Cuts a file being written from its start to its end into pieces of FILE_CHUNK, and gives each as soon as it is full,
// so only two are in memory. The first goes last: what is at the very start of a video's file (how long its pictures
// are, all together) is written only at the end.
export const cutPieces = (give: Give) => {
  const first = new Uint8Array(FILE_CHUNK);
  // The piece being filled, and its number.
  let piece = first;
  let n = 0;
  let size = 0;

  return {
    write: async (bytes: Uint8Array, position: number) => {
      for (let at = 0; at < bytes.length;) {
        const place = position + at;
        const number = Math.floor(place / FILE_CHUNK);
        const inside = place - number * FILE_CHUNK;
        const part = bytes.subarray(at, at + FILE_CHUNK - inside);

        if (number === n + 1) {
          if (n > 0) {
            await give(n, piece, false);
          }

          piece = new Uint8Array(FILE_CHUNK);
          n = number;
        } else if (number !== n && number !== 0) {
          throw new Error('Not written from its start to its end');
        }

        (number === n ? piece : first).set(part, inside);
        size = Math.max(size, place + part.length);
        at += part.length;
      }
    },
    end: async () => {
      const last = piece.slice(0, size - n * FILE_CHUNK);

      if (n > 0) {
        await give(n, last, true);
        await give(0, first, false);
      } else {
        await give(0, last, true);
      }
    },
  };
};

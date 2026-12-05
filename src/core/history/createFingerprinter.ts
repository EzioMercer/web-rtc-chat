import { bytesToHex } from '../crypto/bytesToHex.ts';
import { FILE_CHUNK } from './config.ts';

// A file's fingerprint (see fileOps) worked out as its bytes arrive, keeping at most one piece: for a file this
// device already has, whose bytes are checked and thrown away. `add` in order; `result` once all were added.
export const createFingerprinter = () => {
  const digests: Uint8Array[] = [];
  let piece = new Uint8Array(FILE_CHUNK);
  let filled = 0;
  let work: Promise<void> = Promise.resolve();

  const digest = (bytes: Uint8Array<ArrayBuffer>) => {
    work = work.then(async () => {
      digests.push(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
    });
  };

  return {
    add: (bytes: Uint8Array) => {
      for (let at = 0; at < bytes.length;) {
        const take = Math.min(bytes.length - at, FILE_CHUNK - filled);

        piece.set(bytes.subarray(at, at + take), filled);
        filled += take;
        at += take;

        if (filled === FILE_CHUNK) {
          digest(piece);
          piece = new Uint8Array(FILE_CHUNK);
          filled = 0;
        }
      }
    },
    result: async (): Promise<string> => {
      if (filled) {
        digest(piece.slice(0, filled));
        filled = 0;
      }

      await work;

      const list = new Uint8Array(digests.length * 32);

      digests.forEach((one, i) => list.set(one, i * 32));

      return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', list)));
    },
  };
};

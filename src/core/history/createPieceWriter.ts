import { bytesToHex } from '../crypto/bytesToHex.ts';
import type { BlobRow } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { ContentSink } from './ContentSink.ts';
import { newContent } from './newContent.ts';

// What came of it: the content's fingerprint, and the content itself, saved (`row`, still to be tied to its message:
// see attachWritten) or in memory (`content`).
export type WrittenContent = { hash: string; row?: BlobRow; content?: Blob };

const DIGEST_BYTES = 32;

// Takes a new content's pieces (FILE_CHUNK bytes each, the last one shorter), in any order, and works out its
// fingerprint (see fileOps). Stored, each piece is saved under a new random content id, so the memory holds only what
// is still being written, never the whole content; the content's row comes later, and a tab closed first leaves content
// no row names, a leftover (see removeLostContent).
export const createPieceWriter = (sink: ContentSink, type: string) => {
  const blob = newContent.id();
  const digests: Uint8Array[] = [];
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  let writing: Promise<void> = Promise.resolve();
  let error: unknown = null;
  let cancelled = false;

  const queue = (job: () => Promise<unknown>) => {
    writing = writing.then(job).then(() => undefined, (err: unknown) => {
      error ??= err;
    });
  };

  // Resolves once what was added is saved: before more is added when it comes faster than the device saves it. Throws
  // when it couldn't be saved.
  const written = async () => {
    await writing;

    if (error) {
      throw error;
    }
  };

  return {
    // Piece `n`; `last`: the content ends with it.
    add: (n: number, piece: Uint8Array<ArrayBuffer>, last: boolean) => {
      size += piece.length;

      if (sink === ContentSink.Memory) {
        parts[n] = piece;
      }

      queue(async () => {
        if (error || cancelled) {
          return;
        }

        const [digest] = await Promise.all([
          crypto.subtle.digest('SHA-256', piece),
          sink === ContentSink.Store ? fileStore.writePiece(blob, n, last, piece) : undefined,
        ]);

        digests[n] = new Uint8Array(digest);
      });
    },
    written,
    // Once every piece was added.
    finish: async (): Promise<WrittenContent> => {
      await written();

      const list = new Uint8Array(digests.length * DIGEST_BYTES);

      digests.forEach((digest, n) => list.set(digest, n * DIGEST_BYTES));

      const hash = bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', list)));

      return {
        hash,
        ...(sink === ContentSink.Store ? { row: { id: blob, size, count: digests.length, hash } } : {}),
        ...(sink === ContentSink.Memory ? { content: new Blob(parts, { type }) } : {}),
      };
    },
    // Whether saving failed (no room left), rather than the bytes being wrong.
    saveFailed: () => error !== null,
    // Stopped or wrong: what was saved goes, once the writes under way are done.
    cancel: () => {
      if (cancelled) {
        return;
      }

      cancelled = true;
      parts.length = 0;

      if (sink === ContentSink.Store) {
        queue(() => fileStore.remove([blob]));
      }
    },
  };
};

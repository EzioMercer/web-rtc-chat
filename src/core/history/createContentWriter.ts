import type { BlobRow } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import type { FileShape } from '../storage/fileTypes.ts';
import { FILE_CHUNK } from './config.ts';
import { ContentSink } from './ContentSink.ts';
import { createFingerprinter } from './createFingerprinter.ts';
import { newContent } from './newContent.ts';

// Takes a received file's bytes (unzipped) as they arrive and works out its fingerprint. Stored, each FILE_CHUNK piece
// is saved under a new random content id as soon as it is full, so the memory holds a piece and what is still being
// written, never the whole file; the content's row comes later (see attachReceived), and a tab closed first leaves
// content no row names, a leftover (see removeLostContent). More bytes than announced throw at once; fewer, at
// `finish`.
export const createContentWriter = (size: number, sink: ContentSink, type: string) => {
  const fingerprinter = createFingerprinter();
  const shape: FileShape = { blob: newContent.id(), size, count: Math.ceil(size / FILE_CHUNK) };
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let n = 0;
  let piece = new Uint8Array(Math.min(FILE_CHUNK, size));
  let filled = 0;
  let total = 0;
  let saving: Promise<void> = Promise.resolve();
  let saveError: unknown = null;
  let cancelled = false;

  const save = (job: () => Promise<void>) => {
    saving = saving.then(job).catch((err: unknown) => {
      saveError ??= err;
    });
  };

  const flush = () => {
    const full = piece;
    const at = n;

    n += 1;
    // Empty after the last piece: the size check stops any byte from coming after it.
    piece = new Uint8Array(Math.max(0, Math.min(FILE_CHUNK, size - n * FILE_CHUNK)));
    filled = 0;
    save(() => (saveError || cancelled ? Promise.resolve() : fileStore.writePiece(shape, at, full)));
  };

  return {
    add: (bytes: Uint8Array<ArrayBuffer>) => {
      total += bytes.length;

      if (total > size) {
        throw new Error('More than its size');
      }

      fingerprinter.add(bytes);

      if (sink === ContentSink.Memory) {
        parts.push(bytes);
      } else if (sink === ContentSink.Store) {
        for (let at = 0; at < bytes.length;) {
          const take = Math.min(bytes.length - at, piece.length - filled);

          piece.set(bytes.subarray(at, at + take), filled);
          filled += take;
          at += take;

          if (filled === piece.length) {
            flush();
          }
        }
      }
    },
    // Resolves once what was added is saved: before more is added when it comes faster than the device saves it.
    // Throws when it couldn't be saved.
    written: async () => {
      await saving;

      if (saveError) {
        throw saveError;
      }
    },
    // Once every byte was added: its fingerprint, and the content saved (`row`) or kept (`content`).
    finish: async (): Promise<{ hash: string; row?: BlobRow; content?: Blob }> => {
      if (total !== size) {
        throw new Error('Less than its size');
      }

      await saving;

      if (saveError) {
        throw saveError;
      }

      const hash = await fingerprinter.result();

      return {
        hash,
        ...(sink === ContentSink.Store ? { row: { id: shape.blob, size, count: shape.count, hash } } : {}),
        ...(sink === ContentSink.Memory ? { content: new Blob(parts, { type }) } : {}),
      };
    },
    // Whether saving failed (no room left), rather than the bytes being wrong.
    saveFailed: () => saveError !== null,
    // Stopped or wrong: what was saved goes, once the writes under way are done.
    cancel: () => {
      if (cancelled) {
        return;
      }

      cancelled = true;
      parts.length = 0;

      if (sink === ContentSink.Store) {
        save(() => fileStore.remove([shape.blob]));
      }
    },
  };
};

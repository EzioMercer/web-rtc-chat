import { attachRestored } from '../history/attachRestored.ts';
import type { FileRef } from '../history/contentArrivals.ts';
import { ContentSink } from '../history/ContentSink.ts';
import { createContentWriter } from '../history/createContentWriter.ts';
import { isSaving } from '../history/isSaving.ts';
import { keepRestored } from '../history/keepRestored.ts';
import type { BlobRow } from '../storage/engineTypes.ts';
import { AppError } from '../i18n/AppError.ts';
import { DAMAGED } from './config.ts';

// Takes the bytes of one content of a backup, `row`, that restored files wait for, piece by piece as they are read,
// and gives it to them once it is whole and matches its size and fingerprint. A damaged one throws DAMAGED: only its
// files stay without it. A device that is full throws `file.error.notSaved`: nothing more can come then.
export const restoreContent = (row: BlobRow, typeOf: (file: FileRef) => string) => {
  const writer = createContentWriter(row.size, isSaving() ? ContentSink.Store : ContentSink.Memory, '');

  let left = row.size;

  const check = async <T>(job: () => Promise<T>): Promise<T> => {
    try {
      return await job();
    } catch (err) {
      writer.cancel();
      console.warn('A file could not be restored', err);

      throw new AppError(writer.saveFailed() ? 'file.error.notSaved' : DAMAGED);
    }
  };

  return {
    // Resolves once the piece is saved, so a slow device never has the whole file waiting in memory.
    add: (bytes: Promise<Uint8Array<ArrayBuffer>>) => check(async () => {
      const piece = await bytes;

      writer.add(piece);
      left -= piece.length;
      await writer.written();
    }),
    // Every byte is here: it can be finished without waiting for what follows it.
    whole: () => left === 0,
    finish: async () => {
      const { row: saved, content } = await check(async () => {
        const result = await writer.finish();

        if (result.hash !== row.hash) {
          throw new Error('Not what its fingerprint says');
        }

        return result;
      });

      if (saved) {
        await attachRestored(saved).catch((err: unknown) => {
          console.warn('A restored file could not be saved', err);

          throw new AppError('file.error.notSaved');
        });
      } else if (content) {
        keepRestored(row, content, typeOf);
      }
    },
    cancel: writer.cancel,
  };
};

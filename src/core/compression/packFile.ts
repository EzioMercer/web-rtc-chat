import { askWorker } from '../worker/askWorker.ts';
import { MIN_FILE_BYTES, MIN_FILE_SAVING, ZIP_ON_PAGE_BYTES } from './config.ts';
import { deflateBlob } from './deflateBlob.ts';
import { isCompressible } from './isCompressible.ts';

const startWorker = () => new Worker(new URL('./zipWorker.ts', import.meta.url), { type: 'module' });

// In a worker for a big file; on the page for a small one, or where the worker can't run.
const zip = (file: File): Promise<Blob> => (file.size <= ZIP_ON_PAGE_BYTES
  ? deflateBlob(file)
  : askWorker<Blob>(startWorker, file).catch((err: unknown) => {
      console.warn('The file is zipped on the page', err);

      return deflateBlob(file);
    }));

// The zipped file, when zipping is worth it (text-like files); null to send the file as it is.
export const packFile = async (file: File): Promise<Blob | null> => {
  if (file.size < MIN_FILE_BYTES || !isCompressible(file)) {
    return null;
  }

  const zipped = await zip(file);

  return zipped.size <= file.size * (1 - MIN_FILE_SAVING) ? zipped : null;
};

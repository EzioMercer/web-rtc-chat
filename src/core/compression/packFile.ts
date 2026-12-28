import { askWorker } from '../worker/askWorker.ts';
import { MIN_FILE_BYTES, MIN_FILE_SAVING, ZIP_ON_PAGE_BYTES } from './config.ts';
import { deflateBlob } from './deflateBlob.ts';
import { isCompressible } from './isCompressible.ts';

const startWorker = () => new Worker(new URL('./zipWorker.ts', import.meta.url), { type: 'module' });

// In a worker for a big file; on the page for a small one, or where the worker can't run.
const zip = (file: Blob): Promise<Blob> => (file.size <= ZIP_ON_PAGE_BYTES
  ? deflateBlob(file)
  : askWorker<Blob>(startWorker, file).catch((err: unknown) => {
      console.warn('The file is zipped on the page', err);

      return deflateBlob(file);
    }));

// A file zipped, when that is worth it (text-like files); null to send it as it is. Only then is it read (`load`).
export const packFile = async (
  { name, mime, size }: { name: string; mime: string; size: number },
  load: () => Promise<Blob>,
): Promise<Blob | null> => {
  if (size < MIN_FILE_BYTES || !isCompressible({ name, type: mime })) {
    return null;
  }

  const zipped = await zip(await load());

  return zipped.size <= size * (1 - MIN_FILE_SAVING) ? zipped : null;
};

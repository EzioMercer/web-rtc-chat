import { askWorker } from '../../worker/askWorker.ts';
import { withImage } from '../withImage.ts';
import { drawThumb } from './drawThumb.ts';
import { videoThumb } from './videoThumb.ts';

const startWorker = () => new Worker(new URL('./thumbWorker.ts', import.meta.url), { type: 'module' });

// On the page where a worker can't: one that didn't start, a drawing (SVG).
const pictureThumb = (file: Blob): Promise<Blob> => askWorker<Blob>(startWorker, file)
  .catch(() => withImage(file, drawThumb));

// The small square picture of a photo or video (its file, by its type), a JPEG of THUMB_SIZE pixels at most. Rejects
// when this browser can't show it.
export const makeThumb = (file: Blob): Promise<Blob> => (file.type.startsWith('video/')
  ? videoThumb(file)
  : pictureThumb(file));

import { askWorker } from '../../worker/askWorker.ts';
import { isVideo } from './isVideo.ts';
import { Outlook } from './Outlook.ts';
import { previews } from './previews.ts';
import { smallerPhoto } from './smallerPhoto.ts';
import { startVideoWorker } from './startVideoWorker.ts';
import type { Preview, VideoQuestion } from './types.ts';

const ofPhoto = async (file: File): Promise<Preview> => {
  const copy = await smallerPhoto(file).done;

  return copy ? { outlook: Outlook.Made, bytes: copy.size } : { outlook: Outlook.AsItIs, bytes: file.size };
};

// Without the browser's own video encoder (Firefox on Android) there is no need to look, or to load what looks.
const ofVideo = async (file: File): Promise<Preview> => {
  const question: VideoQuestion = { file, make: false };

  if (typeof VideoEncoder !== 'function') {
    throw new Error('This browser has no video encoder');
  }

  return askWorker<Preview>(startVideoWorker, question);
};

// What will become of a chosen file (see canBeSmaller) sent smaller: a photo's copy is made for it, a video is only
// looked at. Asked for by the Send files window as it shows the file, and once more, for the same answer, as it is
// sent.
export const previewSmaller = (file: File): Promise<Preview> => {
  const known = previews.get(file);

  if (known) {
    return known;
  }

  const asked = (isVideo(file) ? ofVideo : ofPhoto)(file).catch((err: unknown): Preview => {
    console.warn('It can\'t be made smaller here', err);

    return { outlook: Outlook.NotHere, bytes: file.size };
  });

  previews.set(file, asked);

  return asked;
};

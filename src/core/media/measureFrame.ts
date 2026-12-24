import { parseFrame } from '../chat/parseFrame.ts';
import type { Frame } from '../chat/types.ts';
import { MEASURE_WAIT_MS } from './config.ts';

const pictureFrame = (url: string) => new Promise<unknown>((resolve, reject) => {
  const picture = new Image();

  picture.onload = () => resolve({ width: picture.naturalWidth, height: picture.naturalHeight });
  picture.onerror = reject;
  picture.src = url;
});

const videoFrame = (url: string) => new Promise<unknown>((resolve, reject) => {
  const video = document.createElement('video');

  video.preload = 'metadata';
  video.muted = true;
  video.onloadedmetadata = () => {
    resolve({ width: video.videoWidth, height: video.videoHeight });
    video.removeAttribute('src');
    video.load();
  };
  video.onerror = reject;
  video.src = url;
});

// How big a picture or video just chosen is (see Frame), as the browser reads it: undefined for any other file, one it
// can't show, or one that takes it longer than MEASURE_WAIT_MS (it is sent without).
export const measureFrame = async (file: File): Promise<Frame | undefined> => {
  const read = file.type.startsWith('image/') ? pictureFrame : file.type.startsWith('video/') ? videoFrame : null;

  if (!read) {
    return undefined;
  }

  const url = URL.createObjectURL(file);
  const late = new Promise<undefined>((resolve) => {
    setTimeout(resolve, MEASURE_WAIT_MS);
  });

  return Promise.race([read(url), late])
    .then(parseFrame, () => undefined)
    .finally(() => URL.revokeObjectURL(url));
};

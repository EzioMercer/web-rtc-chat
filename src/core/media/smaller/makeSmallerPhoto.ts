import { SMALLER_LEAST_SAVING, SMALLER_PHOTO_QUALITY, SMALLER_PHOTO_SIDE } from '../config.ts';
import { scaleDown } from '../scaleDown.ts';
import { isMoving } from './isMoving.ts';
import { isSeeThrough } from './isSeeThrough.ts';
import type { SmallerPhoto } from './types.ts';

// A photo made smaller (see SMALLER_PHOTO_SIDE), as a JPEG turned the way it is shown. It is drawn anew, so what the
// camera wrote into the file (where and when it was taken, with what) isn't in it. Null when the photo is better sent
// as it is: it moves, some of it is see-through (JPEG has neither), this browser can't read it, or too little would be
// saved.
export const makeSmallerPhoto = async (file: Blob): Promise<SmallerPhoto | null> => {
  if (await isMoving(file)) {
    return null;
  }

  const image = await createImageBitmap(file).catch(() => null);

  if (!image) {
    return null;
  }

  const { width, height } = image;
  const scale = Math.min(1, SMALLER_PHOTO_SIDE / Math.min(width, height));
  const frame = { width: Math.round(width * scale), height: Math.round(height * scale) };
  const canvas = scaleDown(image, { x: 0, y: 0, width, height }, frame);

  // Its memory now, not when the browser gets to it.
  image.close();

  if (isSeeThrough(canvas)) {
    return null;
  }

  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: SMALLER_PHOTO_QUALITY });

  return blob.size <= file.size * (1 - SMALLER_LEAST_SAVING) ? { blob, frame } : null;
};

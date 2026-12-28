import { SMALLER_LEAST_BYTES, SMALLER_VIDEO_LEAST_BYTES } from '../config.ts';
import { isVideo } from './isVideo.ts';

// Photos, as cameras, phones and screenshots make them. Not GIF (it moves) or SVG (it has no pixels).
const PHOTO = /^image\/(?:jpeg|png|webp|avif|heic|heif|bmp)$/;

// Whether a chosen file may have a smaller copy: a photo or a video that isn't small already. Its content may still
// say no (see previewSmaller).
export const canBeSmaller = (file: File): boolean => (isVideo(file)
  ? file.size >= SMALLER_VIDEO_LEAST_BYTES
  : PHOTO.test(file.type) && file.size >= SMALLER_LEAST_BYTES);

import type { Frame } from '../../chat/types.ts';
import { THUMB_QUALITY, THUMB_SIZE } from '../config.ts';
import { drawSquare } from '../drawSquare.ts';

// The small picture of what is shown (a picture, a video standing still) at its own size, `frame`.
export const drawThumb = (shown: CanvasImageSource, frame: Frame): Promise<Blob> => (
  drawSquare(shown, frame, THUMB_SIZE).convertToBlob({ type: 'image/jpeg', quality: THUMB_QUALITY })
);

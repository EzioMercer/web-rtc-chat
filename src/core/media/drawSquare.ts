import type { Frame } from '../chat/types.ts';
import { scaleDown } from './scaleDown.ts';

// The middle square of a picture (its size in pixels is `frame`), drawn `size` pixels wide, or as wide as it is if that
// is less.
export const drawSquare = (picture: CanvasImageSource, { width, height }: Frame, size: number): OffscreenCanvas => {
  const side = Math.min(width, height);
  const to = Math.min(side, size);
  const canvas = scaleDown(
    picture,
    { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side },
    { width: to, height: to },
  );
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;

  // JPEG has no transparency: a see-through PNG gets a white background, not a black one.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, to, to);

  return canvas;
};

import type { Frame } from '../chat/types.ts';
import { MAX_CANVAS_PX } from './config.ts';

// The part of a picture to draw, in its own pixels.
type Area = Frame & { x: number; y: number };

const draw = (source: CanvasImageSource, area: Area, { width, height }: Frame) => {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;

  context.imageSmoothingQuality = 'high';
  context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, width, height);

  return canvas;
};

// `area` of a picture, drawn as big as `to`. Far smaller, it is first drawn 2, 4, 8… times as big and then halved step
// by step: one big step down looks grainy in some browsers.
export const scaleDown = (source: CanvasImageSource, area: Area, to: Frame): OffscreenCanvas => {
  let times = 1;

  while (to.width * times * 2 <= area.width && to.height * times * 2 <= area.height
    && to.width * to.height * (times * 2) ** 2 <= MAX_CANVAS_PX) {
    times *= 2;
  }

  let canvas = draw(source, area, { width: to.width * times, height: to.height * times });

  while (times > 1) {
    times /= 2;

    const { width, height } = canvas;

    canvas = draw(canvas, { x: 0, y: 0, width, height }, { width: to.width * times, height: to.height * times });
  }

  return canvas;
};

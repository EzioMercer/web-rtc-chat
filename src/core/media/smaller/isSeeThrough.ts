// Red, green, blue, alpha.
const PIXEL = 4;
const SOLID = 255;

// Whether any of it is see-through. Also true of a canvas too big for this device, which stays empty.
export const isSeeThrough = (canvas: OffscreenCanvas): boolean => {
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  for (let at = PIXEL - 1; at < data.length; at += PIXEL) {
    if (data[at] !== SOLID) {
      return true;
    }
  }

  return false;
};

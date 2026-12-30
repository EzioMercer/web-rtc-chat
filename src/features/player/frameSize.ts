type Size = { width: number; height: number };

// How big a frame of a video of this shape (width by height; 0: not known) is drawn in a box (px): as big as fits.
export const frameSize = (shape: number, { width, height }: Size): Size => {
  if (!shape) {
    return { width, height };
  }

  return shape > width / height
    ? { width, height: Math.round(width / shape) }
    : { width: Math.round(height * shape), height };
};

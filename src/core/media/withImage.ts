import type { Frame } from '../chat/types.ts';

// A picture's file as the browser shows it, turned as its camera says (EXIF), read into memory: `use` draws it, given
// its size in pixels, before it is let go of. Rejects when it isn't a picture this browser knows.
export const withImage = async <T>(
  file: Blob,
  use: (image: HTMLImageElement, frame: Frame) => T | Promise<T>,
): Promise<T> => {
  const url = URL.createObjectURL(file);
  const image = new Image();

  try {
    image.src = url;
    await image.decode();

    // A drawing (SVG) may have no size of its own.
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('A picture without a size');
    }

    return await use(image, { width: image.naturalWidth, height: image.naturalHeight });
  } finally {
    URL.revokeObjectURL(url);
  }
};

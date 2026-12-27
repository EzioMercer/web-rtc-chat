import { MemoryBlob } from './files.ts';

// The size of every photo on a test's device, in pixels.
export const PHOTO = { width: 4000, height: 3000 };

const SOLID = 255;

// As much of a canvas as a photo needs that is made smaller (see makeSmallerPhoto): what is drawn doesn't matter, and
// the JPEG it gives is a byte for every 20 pixels, always the same for a size.
export class MemoryCanvas {
  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  getContext() {
    return {
      drawImage: () => undefined,
      getImageData: () => ({ data: new Uint8ClampedArray(4).fill(SOLID) }),
    };
  }

  async convertToBlob({ type }: { type: string }) {
    const bytes = Uint8Array.from({ length: this.width * this.height / 20 }, (_, i) => (i * 31) ^ (i >> 7));

    return new MemoryBlob([bytes], { type });
  }
}

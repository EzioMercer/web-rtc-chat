import type { Light } from './types.ts';

// A hex colour ("#3f60de") as amounts of light.
export const lightOf = (color: string): Light => [1, 3, 5].map((at) => {
  const value = parseInt(color.slice(at, at + 2), 16) / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}) as Light;

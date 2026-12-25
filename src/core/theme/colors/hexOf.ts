import type { Light } from './types.ts';

// Amounts of light as a hex colour: the other way round from lightOf.
export const hexOf = (light: Light) => `#${light.map((amount) => {
  const kept = Math.min(1, Math.max(0, amount));
  const value = kept <= 0.0031308 ? 12.92 * kept : 1.055 * kept ** (1 / 2.4) - 0.055;

  return Math.round(value * 255).toString(16).padStart(2, '0');
}).join('')}`;

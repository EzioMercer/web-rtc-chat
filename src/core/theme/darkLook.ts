import { Look } from './types.ts';

// The dark theme with the same contrast: a call is always dark, as videos look best on it.
export const darkLook = (look: Look): Look => (
  look === Look.LightContrast || look === Look.DarkContrast ? Look.DarkContrast : Look.Dark
);

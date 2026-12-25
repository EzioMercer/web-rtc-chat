import css from '../../../styles/colors.css?raw';
import type { NamedColors } from './types.ts';

// The core colours by name, read from their own file, so each has its value in one place.
export const coreColors: NamedColors = Object.fromEntries(
  [...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map(([, name, color]) => [name, color]),
);

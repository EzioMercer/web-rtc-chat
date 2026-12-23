import { AnimationsChoice, ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

export const DEFAULT_THEME: ThemeSettings = {
  theme: ThemeChoice.System,
  contrast: ContrastChoice.System,
  animations: AnimationsChoice.System,
};

// How the device says it is set (index.html asks the same before the first paint).
export const DARK_QUERY = '(prefers-color-scheme: dark)';
export const CONTRAST_QUERY = '(prefers-contrast: more)';
export const STILL_QUERY = '(prefers-reduced-motion: reduce)';

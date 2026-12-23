import { ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

export const DEFAULT_THEME: ThemeSettings = { theme: ThemeChoice.Auto, contrast: ContrastChoice.Auto };

// How the device says it is set (index.html asks the same before the first paint).
export const DARK_QUERY = '(prefers-color-scheme: dark)';
export const CONTRAST_QUERY = '(prefers-contrast: more)';

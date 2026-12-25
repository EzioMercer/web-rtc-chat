import { AnimationsChoice, ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

export const DEFAULT_THEME: ThemeSettings = {
  theme: ThemeChoice.System,
  contrast: ContrastChoice.System,
  animations: AnimationsChoice.System,
  colors: null,
};

// The app's own colour (--blue-70 in colors.css), which the core colours were made around.
export const OWN_COLOR = '#3f60de';

// What is saved in place of the chosen colour when the colours are from a file.
export const FROM_FILE = 'file';

// The page's <style> with the chosen colours: index.html puts it there before the first paint.
export const COLORS_STYLE = 'colors';

// How the device says it is set (index.html asks the same before the first paint).
export const DARK_QUERY = '(prefers-color-scheme: dark)';
export const CONTRAST_QUERY = '(prefers-contrast: more)';
export const STILL_QUERY = '(prefers-reduced-motion: reduce)';

import { early } from '../storage/early.ts';
import { DEFAULT_THEME } from './config.ts';
import { ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

const isTheme = (value: number): value is ThemeChoice => value in ThemeChoice;

const isContrast = (value: number): value is ContrastChoice => value in ContrastChoice;

// The saved choice ("2,1": theme and contrast), or following the device in both; anything odd in it counts as that too.
export const readTheme = (): ThemeSettings => {
  const [theme, contrast] = (early.theme.read() ?? '').split(',').map(Number);

  return {
    theme: isTheme(theme) ? theme : DEFAULT_THEME.theme,
    contrast: isContrast(contrast) ? contrast : DEFAULT_THEME.contrast,
  };
};

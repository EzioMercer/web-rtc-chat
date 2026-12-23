import { early } from '../storage/early.ts';
import { DEFAULT_THEME } from './config.ts';
import { AnimationsChoice, ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

const isTheme = (value: number): value is ThemeChoice => value in ThemeChoice;

const isContrast = (value: number): value is ContrastChoice => value in ContrastChoice;

const isAnimations = (value: number): value is AnimationsChoice => value in AnimationsChoice;

// The saved choice ("2,1,0": theme, contrast and animations), or following the device in all; anything odd in it counts
// as that too.
export const readTheme = (): ThemeSettings => {
  const [theme, contrast, animations] = (early.theme.read() ?? '').split(',').map(Number);

  return {
    theme: isTheme(theme) ? theme : DEFAULT_THEME.theme,
    contrast: isContrast(contrast) ? contrast : DEFAULT_THEME.contrast,
    animations: isAnimations(animations) ? animations : DEFAULT_THEME.animations,
  };
};

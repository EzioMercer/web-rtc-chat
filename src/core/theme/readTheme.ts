import { early } from '../storage/early.ts';
import { DEFAULT_THEME } from './config.ts';
import { isColor } from './isColor.ts';
import { AnimationsChoice, ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

const isTheme = (value: number): value is ThemeChoice => value in ThemeChoice;

const isContrast = (value: number): value is ContrastChoice => value in ContrastChoice;

const isAnimations = (value: number): value is AnimationsChoice => value in AnimationsChoice;

// The saved choice ("2,1,0": theme, contrast and animations; with a colour "2,1,0,#d81b60" and its styles on the next
// line), or following the device in all, in the app's own colour; anything odd in it counts as that too.
export const readTheme = (): ThemeSettings => {
  const [choices, css] = (early.theme.read() ?? '').split('\n');
  const [theme, contrast, animations] = choices.split(',').map(Number);
  const main = choices.split(',')[3];

  return {
    theme: isTheme(theme) ? theme : DEFAULT_THEME.theme,
    contrast: isContrast(contrast) ? contrast : DEFAULT_THEME.contrast,
    animations: isAnimations(animations) ? animations : DEFAULT_THEME.animations,
    colors: isColor(main) && css ? { main, css } : DEFAULT_THEME.colors,
  };
};

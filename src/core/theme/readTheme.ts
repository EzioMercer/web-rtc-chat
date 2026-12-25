import { early } from '../storage/early.ts';
import { DEFAULT_THEME, FROM_FILE } from './config.ts';
import { isColor } from './isColor.ts';
import { AnimationsChoice, ContrastChoice, ThemeChoice, type ThemeColors, type ThemeSettings } from './types.ts';

const isTheme = (value: number): value is ThemeChoice => value in ThemeChoice;

const isContrast = (value: number): value is ContrastChoice => value in ContrastChoice;

const isAnimations = (value: number): value is AnimationsChoice => value in AnimationsChoice;

const colorsOf = (main: string | undefined, css: string | undefined): ThemeColors | null => {
  if (!css) {
    return null;
  }

  return isColor(main) ? { main, css } : main === FROM_FILE ? { main: null, css } : null;
};

// The saved choice ("2,1,0": theme, contrast and animations; with a colour "2,1,0,#d81b60", or a file's "2,1,0,file",
// and the styles on the next line), or following the device in all, in the app's own colours; anything odd in it counts
// as that too.
export const readTheme = (): ThemeSettings => {
  const [choices, css] = (early.theme.read() ?? '').split('\n');
  const [theme, contrast, animations] = choices.split(',').map(Number);

  return {
    theme: isTheme(theme) ? theme : DEFAULT_THEME.theme,
    contrast: isContrast(contrast) ? contrast : DEFAULT_THEME.contrast,
    animations: isAnimations(animations) ? animations : DEFAULT_THEME.animations,
    colors: colorsOf(choices.split(',')[3], css),
  };
};

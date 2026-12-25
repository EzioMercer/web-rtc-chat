import darkContrast from '../../../styles/themes/dark-contrast.css?raw';
import dark from '../../../styles/themes/dark.css?raw';
import lightContrast from '../../../styles/themes/light-contrast.css?raw';
import light from '../../../styles/themes/light.css?raw';
import { Look } from '../types.ts';

// Each theme's own file, as text.
export const themeFiles: Record<Look, string> = {
  [Look.Light]: light,
  [Look.Dark]: dark,
  [Look.LightContrast]: lightContrast,
  [Look.DarkContrast]: darkContrast,
};

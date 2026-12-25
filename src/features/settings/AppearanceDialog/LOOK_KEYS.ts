import type { PlainKey } from '../../../core/i18n/types.ts';
import { Look } from '../../../core/theme/types.ts';

// Each theme by the choices of the window that lead to it.
export const LOOK_KEYS: Record<Look, PlainKey[]> = {
  [Look.Light]: ['appearance.light'],
  [Look.Dark]: ['appearance.dark'],
  [Look.LightContrast]: ['appearance.light', 'appearance.contrast'],
  [Look.DarkContrast]: ['appearance.dark', 'appearance.contrast'],
};

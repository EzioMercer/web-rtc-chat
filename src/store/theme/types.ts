import type { Look, ThemeSettings } from '../../core/theme/types.ts';

export type ThemeState = ThemeSettings & {
  // The theme shown: the choice, or the device's.
  look: Look;
};

import type { Look, Motion, ThemeSettings } from '../../core/theme/types.ts';

export type ThemeState = ThemeSettings & {
  // The theme shown: the choice, or the device's.
  look: Look;
  // Whether things move, the same way.
  motion: Motion;
};

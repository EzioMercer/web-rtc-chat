import { ThemeChoice } from '../../../core/theme/types.ts';

// The themes' names, in the window and in Settings' row.
export const THEME_KEYS = {
  [ThemeChoice.System]: 'appearance.system',
  [ThemeChoice.Light]: 'appearance.light',
  [ThemeChoice.Dark]: 'appearance.dark',
} as const;

import { ThemeChoice } from '../../../core/theme/types.ts';

// The themes' names, in the window and in Settings' row.
export const THEME_KEYS = {
  [ThemeChoice.System]: 'theme.system',
  [ThemeChoice.Light]: 'theme.light',
  [ThemeChoice.Dark]: 'theme.dark',
} as const;

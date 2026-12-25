import { isSaving } from '../history/isSaving.ts';
import { early } from '../storage/early.ts';
import { DEFAULT_THEME, FROM_FILE } from './config.ts';
import type { ThemeSettings } from './types.ts';

const written = ({ theme, contrast, animations, colors }: ThemeSettings) => {
  const choices = [theme, contrast, animations];

  return colors ? `${[...choices, colors.main ?? FROM_FILE].join()}\n${colors.css}` : choices.join();
};

// Following the device in all of it, in the app's own colour, leaves nothing saved. Temporary identities save nothing.
export const saveTheme = (settings: ThemeSettings) => {
  if (isSaving()) {
    early.theme.write(written(settings) === written(DEFAULT_THEME) ? null : written(settings));
  }
};

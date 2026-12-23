import { isSaving } from '../history/isSaving.ts';
import { early } from '../storage/early.ts';
import { DEFAULT_THEME } from './config.ts';
import type { ThemeSettings } from './types.ts';

const written = ({ theme, contrast, animations }: ThemeSettings) => [theme, contrast, animations].join();

// Following the device in all of it leaves nothing saved. Temporary identities save nothing.
export const saveTheme = (settings: ThemeSettings) => {
  if (isSaving()) {
    early.theme.write(written(settings) === written(DEFAULT_THEME) ? null : written(settings));
  }
};

import { isSaving } from '../history/isSaving.ts';
import { early } from '../storage/early.ts';
import { ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

// Following the device in both leaves nothing saved. Temporary identities save nothing.
export const saveTheme = ({ theme, contrast }: ThemeSettings) => {
  if (isSaving()) {
    early.theme.write(theme === ThemeChoice.Auto && contrast === ContrastChoice.Auto ? null : `${theme},${contrast}`);
  }
};

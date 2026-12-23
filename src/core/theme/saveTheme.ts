import { isSaving } from '../history/isSaving.ts';
import { early } from '../storage/early.ts';
import { ContrastChoice, ThemeChoice, type ThemeSettings } from './types.ts';

// Following the device in both leaves nothing saved. Temporary identities save nothing.
export const saveTheme = ({ theme, contrast }: ThemeSettings) => {
  if (isSaving()) {
    const system = theme === ThemeChoice.System && contrast === ContrastChoice.System;

    early.theme.write(system ? null : `${theme},${contrast}`);
  }
};

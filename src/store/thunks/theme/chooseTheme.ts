import { saveTheme } from '../../../core/theme/saveTheme.ts';
import type { ThemeSettings } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { showTheme } from './showTheme.ts';

// The theme or the contrast chosen in Settings: shown at once and kept on this device.
export const chooseTheme = (choice: Partial<ThemeSettings>): AppThunk => (dispatch, getState) => {
  const { theme, contrast } = { ...getState().theme, ...choice };

  dispatch(showTheme({ theme, contrast }));
  saveTheme({ theme, contrast });
};

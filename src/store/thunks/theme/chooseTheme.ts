import { saveTheme } from '../../../core/theme/saveTheme.ts';
import type { ThemeSettings } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { showTheme } from './showTheme.ts';

// The theme, the contrast, the animations or the colour chosen in Settings: shown at once and kept on this device.
export const chooseTheme = (choice: Partial<ThemeSettings>): AppThunk => (dispatch, getState) => {
  const settings = { ...getState().theme, ...choice };

  dispatch(showTheme(settings));
  saveTheme(settings);
};

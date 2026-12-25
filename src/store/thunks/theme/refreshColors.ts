import { colorsCss } from '../../../core/theme/colors/colorsCss.ts';
import type { AppThunk } from '../../store.ts';
import { chooseColor } from './chooseColor.ts';

// The chosen colour's styles were made by the version of the app it was chosen in: another one may have more names, or
// make them differently (a file's stay as they are). Looked at once the app rests (App.tsx), as what makes them isn't
// in the first download.
export const refreshColors = (): AppThunk => (dispatch, getState) => {
  const { colors } = getState().theme;

  if (colors?.main && colorsCss(colors.main) !== colors.css) {
    dispatch(chooseColor(colors.main));
  }
};

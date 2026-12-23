import { deviceLook } from '../../../core/theme/deviceLook.ts';
import { lookFor } from '../../../core/theme/lookFor.ts';
import { showLook } from '../../../core/theme/showLook.ts';
import type { ThemeSettings } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { themeShown } from '../../theme/themeSlice.ts';

// Shows a choice of theme and contrast, as the device is set now.
export const showTheme = ({ theme, contrast }: ThemeSettings): AppThunk => (dispatch) => {
  const look = lookFor({ theme, contrast }, deviceLook());

  showLook(look);
  dispatch(themeShown({ theme, contrast, look }));
};

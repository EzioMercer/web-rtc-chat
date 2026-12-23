import { deviceLook } from '../../../core/theme/deviceLook.ts';
import { lookFor } from '../../../core/theme/lookFor.ts';
import { motionFor } from '../../../core/theme/motionFor.ts';
import { showLook } from '../../../core/theme/showLook.ts';
import type { ThemeSettings } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { themeShown } from '../../theme/themeSlice.ts';

// Shows a choice of theme, contrast and animations, as the device is set now.
export const showTheme = ({ theme, contrast, animations }: ThemeSettings): AppThunk => (dispatch) => {
  const device = deviceLook();
  const look = lookFor({ theme, contrast }, device);
  const motion = motionFor(animations, device);

  showLook(look, motion);
  dispatch(themeShown({ theme, contrast, animations, look, motion }));
};

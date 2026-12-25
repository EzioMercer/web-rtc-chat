import { deviceLook } from '../../../core/theme/deviceLook.ts';
import { lookFor } from '../../../core/theme/lookFor.ts';
import { motionFor } from '../../../core/theme/motionFor.ts';
import { showColors } from '../../../core/theme/showColors.ts';
import { showLook } from '../../../core/theme/showLook.ts';
import type { ThemeSettings } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { themeShown } from '../../theme/themeSlice.ts';

// Shows a choice of theme, contrast, animations and colour, as the device is set now.
export const showTheme = ({ theme, contrast, animations, colors }: ThemeSettings): AppThunk => (dispatch) => {
  const device = deviceLook();
  const look = lookFor({ theme, contrast }, device);
  const motion = motionFor(animations, device);

  // First: the browser's own bars take the colour of what is shown.
  showColors(colors?.css ?? '');
  showLook(look, motion);
  dispatch(themeShown({ theme, contrast, animations, colors, look, motion }));
};

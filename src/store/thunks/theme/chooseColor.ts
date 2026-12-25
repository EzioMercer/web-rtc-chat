import { colorsCss } from '../../../core/theme/colors/colorsCss.ts';
import { OWN_COLOR } from '../../../core/theme/config.ts';
import type { AppThunk } from '../../store.ts';
import { chooseTheme } from './chooseTheme.ts';

// The app's colour chosen in Settings: everything else is made from it. The app's own one is as it was made.
export const chooseColor = (main: string): AppThunk => chooseTheme({
  colors: main === OWN_COLOR ? null : { main, css: colorsCss(main) },
});

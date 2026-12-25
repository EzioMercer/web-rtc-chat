import { AppError } from '../../../core/i18n/AppError.ts';
import { MOST_FILE_BYTES } from '../../../core/theme/colors/config.ts';
import { partsCss } from '../../../core/theme/colors/partsCss.ts';
import { partsOf } from '../../../core/theme/colors/partsOf.ts';
import { readColors } from '../../../core/theme/colors/readColors.ts';
import type { WeakPair } from '../../../core/theme/colors/types.ts';
import { weakPairs } from '../../../core/theme/colors/weakPairs.ts';
import { showColors } from '../../../core/theme/showColors.ts';
import type { ThemeColors } from '../../../core/theme/types.ts';
import type { AppThunk } from '../../store.ts';
import { chooseTheme } from './chooseTheme.ts';

type Opened = {
  // Null: the file changes nothing, so the app is in its own colours.
  colors: ThemeColors | null;
  // Names in it that weren't used.
  skipped: string[];
  // What is hard to see with it.
  weak: WeakPair[];
};

// Gives the app the colours of a colour file, kept on this device as any choice of its look.
export const openColors = (file: File): AppThunk<Promise<Opened>> => async (dispatch) => {
  const read = file.size > MOST_FILE_BYTES ? null : readColors(await file.text());

  if (!read) {
    throw new AppError('appearance.file.none');
  }

  const css = partsCss(read.parts);

  if (css === partsCss(partsOf(''))) {
    dispatch(chooseTheme({ colors: null }));

    return { colors: null, skipped: read.skipped, weak: [] };
  }

  // Looked at on the page itself, before the browser paints it.
  showColors(css);

  const weak = weakPairs();
  const colors = { main: null, css: partsCss(read.parts, weak.map(({ look }) => look)) };

  dispatch(chooseTheme({ colors }));

  return { colors, skipped: read.skipped, weak };
};

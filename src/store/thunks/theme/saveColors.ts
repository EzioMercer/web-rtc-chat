import { COLOR_FILE_NAME } from '../../../core/theme/colors/config.ts';
import { partsOf } from '../../../core/theme/colors/partsOf.ts';
import { writeColors } from '../../../core/theme/colors/writeColors.ts';
import { saveFile } from '../../../utils/saveFile.ts';
import type { AppThunk } from '../../store.ts';

// Saves the app's colours as they are now to a file: to change them there (see openColors), or give them to someone.
export const saveColors = (): AppThunk => (_dispatch, getState) => {
  saveFile(COLOR_FILE_NAME, [writeColors(partsOf(getState().theme.colors?.css ?? ''))]);
};

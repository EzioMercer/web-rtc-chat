import { readTheme } from '../../../core/theme/readTheme.ts';
import { watchDevice } from '../../../core/theme/watchDevice.ts';
import type { AppThunk } from '../../store.ts';
import { showTheme } from './showTheme.ts';

// On page load: the saved choice, followed by the device's changes from then on.
export const startTheme = (): AppThunk => (dispatch, getState) => {
  dispatch(showTheme(readTheme()));
  watchDevice(() => dispatch(showTheme(getState().theme)));
};

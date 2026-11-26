import { readLanguage } from '../../../core/i18n/readLanguage.ts';
import type { AppThunk } from '../../store.ts';
import { setLanguage } from './setLanguage.ts';

// Before the first screen: the saved language, or the device's. While following the device, a change of the
// browser's languages is followed at once.
export const startLanguage = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  await dispatch(setLanguage(await readLanguage(), false));

  window.addEventListener('languagechange', () => {
    if (getState().app.chosenLanguage === null) {
      void dispatch(setLanguage(null, false));
    }
  });
};

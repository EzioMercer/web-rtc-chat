import { readLanguage } from '../../../core/i18n/readLanguage.ts';
import { readLanguages } from '../../../core/i18n/readLanguages.ts';
import { keepLanguages } from '../../../core/worker/keepLanguages.ts';
import { languagesChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';
import { setLanguage } from './setLanguage.ts';

// Before the first screen: the saved language, or the device's (downloaded on the first visit). The worker is told
// which languages this device has, so it keeps them, also through an update. While following the device, a change of
// the browser's languages is followed at once.
export const startLanguage = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const languages = await readLanguages();

  dispatch(languagesChanged(languages));
  keepLanguages(languages);
  await dispatch(setLanguage(await readLanguage(), false));

  window.addEventListener('languagechange', () => {
    if (getState().app.chosenLanguage === null) {
      void dispatch(setLanguage(null, false));
    }
  });
};

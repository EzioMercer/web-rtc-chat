import { ENGLISH } from '../../../core/i18n/languageFiles.ts';
import { saveLanguages } from '../../../core/i18n/saveLanguages.ts';
import { keepLanguages } from '../../../core/worker/keepLanguages.ts';
import { languagesChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';

// A language's file just loaded: it is on this device from now on (saved, and kept by the worker).
export const keepLanguage = (code: string): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { languages } = getState().app;

  if (code === ENGLISH || languages.includes(code)) {
    return;
  }

  const next = [...languages, code].sort();

  dispatch(languagesChanged(next));
  keepLanguages(next);
  await saveLanguages(next).catch(error => console.warn('Languages not saved', error));
};

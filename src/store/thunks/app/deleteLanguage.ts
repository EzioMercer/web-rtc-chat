import { loadedTexts } from '../../../core/i18n/state.ts';
import { saveLanguages } from '../../../core/i18n/saveLanguages.ts';
import { keepLanguages } from '../../../core/worker/keepLanguages.ts';
import { languagesChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';

// Removes a downloaded language from this device (never the one shown: the list doesn't offer it). Choosing it again
// downloads it again.
export const deleteLanguage = (code: string): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { languages, language } = getState().app;

  if (code === language) {
    return;
  }

  const next = languages.filter(kept => kept !== code);

  loadedTexts.delete(code);
  dispatch(languagesChanged(next));
  keepLanguages(next);
  await saveLanguages(next).catch(error => console.warn('Languages not saved', error));
};

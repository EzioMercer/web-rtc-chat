import { ENGLISH } from '../../../core/i18n/languageFiles.ts';
import { loadLanguage } from '../../../core/i18n/loadLanguage.ts';
import { pickLanguage } from '../../../core/i18n/pickLanguage.ts';
import { saveLanguage } from '../../../core/i18n/saveLanguage.ts';
import { textDirection } from '../../../core/i18n/textDirection.ts';
import { languageChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';

// Only the latest choice is shown, when quick choices' files arrive out of order.
let latest = 0;

// Shows the app in a language: `chosen`, or the device's (null). Its file is loaded first, so nothing shows
// half-translated; if it can't be (offline before the app was kept), English. With `save`, the choice is kept for
// the next start.
export const setLanguage = (chosen: string | null, save = true): AppThunk<Promise<void>> => async (dispatch) => {
  const attempt = ++latest;
  let shown = chosen ?? pickLanguage(navigator.languages);

  try {
    await loadLanguage(shown);
  } catch (error) {
    console.warn('Language file not loaded', error);
    shown = ENGLISH;
  }

  if (attempt !== latest) {
    return;
  }

  dispatch(languageChanged({ chosen, shown }));
  document.documentElement.lang = shown;
  document.documentElement.dir = textDirection(shown);

  if (save) {
    await saveLanguage(chosen).catch(error => console.warn('Language not saved', error));
  }
};

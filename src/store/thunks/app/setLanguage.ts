import { ENGLISH } from '../../../core/i18n/languageFiles.ts';
import { loadLanguage } from '../../../core/i18n/loadLanguage.ts';
import { pickLanguage } from '../../../core/i18n/pickLanguage.ts';
import { saveLanguage } from '../../../core/i18n/saveLanguage.ts';
import { textDirection } from '../../../core/i18n/textDirection.ts';
import { languageChanged, languageFailed, languageLoading } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';
import { keepLanguage } from './keepLanguage.ts';

// Only the latest choice is shown, when quick choices' files arrive out of order.
let latest = 0;
// Whether a language is shown yet: until then, a file that can't be downloaded means English.
let started = false;

// Shows the app in a language: `chosen`, or the device's (null). Its file is downloaded first if it isn't on this
// device, while the language shown stays, so nothing shows half-translated and nothing on screen is lost: only the
// words change. If it can't be downloaded, the language shown stays and the failure is noted for the list; at start,
// with nothing shown yet, English. With `save`, the choice is kept for the next start.
export const setLanguage = (chosen: string | null, save = true): AppThunk<Promise<void>> => async (dispatch) => {
  const attempt = ++latest;
  let shown = chosen ?? pickLanguage(navigator.languages);

  dispatch(languageLoading(shown));

  try {
    await loadLanguage(shown);
  } catch (error) {
    console.warn('Language file not loaded', error);

    if (attempt === latest) {
      dispatch(languageLoading(null));
      dispatch(languageFailed(shown));
    }

    if (started) {
      return;
    }

    shown = ENGLISH;
  }

  if (attempt !== latest) {
    return;
  }

  started = true;
  dispatch(languageLoading(null));
  dispatch(languageChanged({ chosen, shown }));
  document.documentElement.lang = shown;
  document.documentElement.dir = textDirection(shown);
  await dispatch(keepLanguage(shown));

  if (save) {
    await saveLanguage(chosen).catch(error => console.warn('Language not saved', error));
  }
};

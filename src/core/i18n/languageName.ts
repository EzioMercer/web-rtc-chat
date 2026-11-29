import { capitalize } from '../../utils/capitalize.ts';
import { fallbackWords } from '../format/fallbackWords.ts';

// A language's name, in the language `inLanguage` ("Deutsch" in German, "German" in English), capitalized the way
// that language does it (ours where the browser lacks it, see fallbackWords).
export const languageName = (code: string, inLanguage = code): string => {
  const name = fallbackWords(inLanguage)?.languages[code]
    ?? new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code)
    ?? code;

  return capitalize(name, inLanguage);
};

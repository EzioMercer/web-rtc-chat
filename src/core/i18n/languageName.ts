import { capitalize } from '../../utils/capitalize.ts';

// A language's name, in the language `inLanguage` ("Deutsch" in German, "German" in English), capitalized the way
// that language does it.
export const languageName = (code: string, inLanguage = code): string => (
  capitalize(new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code) ?? code, inLanguage)
);

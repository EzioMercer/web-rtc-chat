import { capitalize } from '../../utils/capitalize.ts';
import { intlFallback } from './intlFallback.ts';
import { OWN_NAMES } from './ownNames.ts';

// A language's name, in the language `inLanguage` ("Deutsch" in German, "German" in English), capitalized the way
// that language does it. Its own name is built in (OWN_NAMES: its file may not be downloaded yet), other names come
// from Intl, or from the language's file where the browser lacks them (see intlFallback).
export const languageName = (code: string, inLanguage = code): string => {
  const name = (code === inLanguage ? OWN_NAMES[code] : intlFallback(inLanguage).languages?.[code])
    ?? new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code)
    ?? code;

  return capitalize(name, inLanguage);
};

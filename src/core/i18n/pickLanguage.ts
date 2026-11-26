import { ENGLISH, LANGUAGES } from './languageFiles.ts';

const maximize = (code: string): Intl.Locale | null => {
  try {
    return new Intl.Locale(code).maximize();
  } catch {
    return null;
  }
};

// The language to show for the browser's list of languages (navigator.languages, the user's order): the first one
// the app has, exactly ("pt-BR") or the same language in the same script ("pt-PT" reads pt-BR, "zh-SG" reads
// zh-Hans, but "zh-TW" is written in other characters, so it doesn't). English if none.
export const pickLanguage = (preferred: readonly string[]): string => {
  for (const wanted of preferred) {
    const exact = LANGUAGES.find(code => code.toLowerCase() === wanted.toLowerCase());

    if (exact) {
      return exact;
    }

    const want = maximize(wanted);
    const close = want && LANGUAGES.find((code) => {
      const have = maximize(code);

      return have?.language === want.language && have.script === want.script;
    });

    if (close) {
      return close;
    }
  }

  return ENGLISH;
};

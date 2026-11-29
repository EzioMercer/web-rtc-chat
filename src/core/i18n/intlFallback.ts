import { loadedTexts } from './state.ts';
import type { IntlFallback } from './types.ts';

const NONE: IntlFallback = { dates: null, numbers: null, languages: null, regions: null };

const kept = new Map<string, IntlFallback>();

// The one place that checks which parts of Intl this browser has for a language. Some say they support a language
// but carry none of its data (Chrome and Edge for Azerbaijani: see scripts/make-intl-words.mjs, which uses the same
// probes to find such languages and puts CLDR's words into their files). A part is taken from those words where the
// browser writes it as English does or as a bare code, while the words say otherwise; everything else is Intl's own.
export const intlFallback = (language: string): IntlFallback => {
  const words = loadedTexts.get(language)?.['@intl'];

  if (!words) {
    return NONE;
  }

  const known = kept.get(language);

  if (known) {
    return known;
  }

  const january = (code: string) => new Intl.DateTimeFormat(code, { month: 'long', timeZone: 'UTC' }).format(0);

  const number = (code: string) => new Intl.NumberFormat(code).format(1234567.5);

  const french = (code: string) => new Intl.DisplayNames([code], { type: 'language' }).of('fr') ?? 'fr';

  const germany = (code: string) => new Intl.DisplayNames([code], { type: 'region' }).of('DE') ?? 'DE';

  // What a browser lacking a part writes instead of ours: English, or a bare code ("M01" for January, "fr").
  const lacks = (make: (code: string) => string, ours: string, raw: RegExp | null) => {
    const written = make(language);

    return written !== ours && (written === make('en') || (raw?.test(written) ?? false));
  };

  const fallback: IntlFallback = {
    dates: lacks(january, words.months[0], /^M\d+$/) ? words : null,
    numbers: lacks(number, number(words.numbers), null) ? words.numbers : null,
    languages: lacks(french, words.languages.fr, /^fr$/) ? words.languages : null,
    regions: lacks(germany, words.regions.DE, /^DE$/) ? words.regions : null,
  };

  kept.set(language, fallback);

  return fallback;
};

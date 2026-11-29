import { type CountryCode, getCountries, getCountryCallingCode } from 'libphonenumber-js/mobile';
import { fallbackWords } from '../../format/fallbackWords.ts';
import { FALLBACK_REGIONS } from './fallbackRegions.ts';
import type { CountryOption } from './types.ts';

// Every country with a phone code, named in the app's `language` (ours where the browser lacks the names, see
// fallbackWords) and in English for searching, sorted by name.
export const countryOptions = (language: string): CountryOption[] => {
  const ours = fallbackWords(language) ? FALLBACK_REGIONS[language] : undefined;
  const intl = new Intl.DisplayNames([language], { type: 'region', fallback: 'code' });
  const local = { of: (code: string) => ours?.[code] ?? intl.of(code) };
  const english = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' });
  const collator = new Intl.Collator(language);

  return getCountries()
    .map((code: CountryCode) => ({
      code,
      name: local.of(code) ?? code,
      englishName: english.of(code) ?? code,
      callingCode: `+${getCountryCallingCode(code)}`,
    }))
    .sort((a, b) => collator.compare(a.name, b.name));
};

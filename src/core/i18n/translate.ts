import en from '../../locales/en.json';
import { loadedTexts } from './state.ts';
import type { EnglishTexts, PluralForms, TextKey, TextValues } from './types.ts';

const plurals = new Map<string, Intl.PluralRules>();
const numbers = new Map<string, Intl.NumberFormat>();

const cached = <T>(map: Map<string, T>, language: string, make: () => T): T => {
  const kept = map.get(language) ?? make();

  map.set(language, kept);

  return kept;
};

const pickForm = (forms: PluralForms, language: string, count: number | undefined): string => {
  if (count === undefined) {
    return forms.other;
  }

  const form = cached(plurals, language, () => new Intl.PluralRules(language)).select(count);

  return forms[form] ?? forms.other;
};

// A key's text in `language` (English when that file lacks it), its plural form picked by `count` and its
// {placeholders} filled. A placeholder without a value stays as it is, so a mistake shows instead of vanishing.
export const translate = (language: string, key: TextKey, values: TextValues = {}): string => {
  const entry = loadedTexts.get(language)?.[key] ?? (en as Partial<EnglishTexts>)[key];

  // A key this version doesn't have (in a note saved by another version): shown as it is rather than failing.
  if (entry === undefined) {
    return key;
  }

  const count = typeof values.count === 'number' ? values.count : undefined;
  const text = typeof entry === 'string' ? entry : pickForm(entry, language, count);

  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];

    if (value === undefined) {
      return match;
    }

    if (typeof value === 'number') {
      return cached(numbers, language, () => new Intl.NumberFormat(language)).format(value);
    }

    return typeof value === 'string' ? value : translate(language, value.key, value.values);
  });
};

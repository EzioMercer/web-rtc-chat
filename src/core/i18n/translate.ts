import en from '../../locales/en.json';
import { DEFAULT_FORMATS } from '../format/config.ts';
import { makeFormat } from '../format/makeFormat.ts';
import type { Format } from '../format/types.ts';
import { loadedTexts } from './state.ts';
import type { EnglishTexts, PluralForms, TextKey, TextValues } from './types.ts';

const plurals = new Map<string, Intl.PluralRules>();
// Without the device's formats (the connection log, tests): each language's own way.
const plainFormats = new Map<string, Format>();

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
// {placeholders} filled, numbers, sizes and times written by `format`. A placeholder without a value stays as it is,
// so a mistake shows instead of vanishing.
export const translate = (
  language: string,
  key: TextKey,
  values: TextValues = {},
  format: Format = cached(plainFormats, language, () => makeFormat(language, DEFAULT_FORMATS)),
): string => {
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
      return format.number(value);
    }

    if (typeof value === 'string') {
      return value;
    }

    if ('bytes' in value) {
      return format.bytes(value.bytes);
    }

    return 'time' in value ? format.time(value.time) : translate(language, value.key, value.values, format);
  });
};

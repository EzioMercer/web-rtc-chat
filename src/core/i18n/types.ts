import type en from '../../locales/en.json';

// A sentence with a number in it, written once for each plural form its language has (Intl.PluralRules: English
// has "one" and "other", Russian also "few" and "many", Japanese only "other"). `other` is always there.
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

// English, the app's own language: every key is in it.
export type EnglishTexts = typeof en;

export type TextKey = keyof EnglishTexts;

// The keys whose text has plural forms: they need a `count`.
export type PluralKey = { [K in TextKey]: EnglishTexts[K] extends string ? never : K }[TextKey];

// The keys of plain texts, without plural forms.
export type PlainKey = Exclude<TextKey, PluralKey>;

// A language file: the same keys as English (checked at build, see scripts/check-locales.mjs).
export type Texts = Partial<Record<TextKey, string | PluralForms>>;

// What fills a text's {placeholders}. Numbers are written the language's way; `count` also picks the plural form;
// a TextRef is translated too (a part that has words of its own); a size ({ bytes }) and a time of day ({ time }, ms
// since 1970) are written as the device's formats say, when shown, so a saved note follows a later change.
export type TextValues = { [name: string]: string | number | TextRef | { bytes: number } | { time: number } };

// A text to show later, kept as its key and values (in Redux, in errors): it is turned into words where it is shown,
// so it follows the language.
export type TextRef = { key: PlainKey; values?: TextValues }
  | { key: PluralKey; values: TextValues & { count: number } };

// Turns a key into text in the language in use (see useT).
export type Translate = {
  (key: PlainKey, values?: TextValues): string;
  (key: PluralKey, values: TextValues & { count: number }): string;
  (text: TextRef): string;
};

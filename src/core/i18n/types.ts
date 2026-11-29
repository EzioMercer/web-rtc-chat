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

// A language file: the same keys as English (checked at build, see scripts/check-locales.mjs), and the Intl words
// some browser lacks for it, if any.
export type Texts = Partial<Record<TextKey, string | PluralForms>> & { '@intl'?: IntlWords };

// A language's Intl words from CLDR, for browsers that lack them (written by scripts/make-intl-words.mjs, used through
// intlFallback). Days are Sunday first, like Date's getDay().
export type IntlWords = {
  // A language whose numbers are written the same way (1.234,5 and 1,5 MB), which the browser has.
  numbers: string;
  months: string[];
  // The forms next to a day, where they differ ("февраля" beside "февраль").
  monthsWithDay?: string[];
  monthsShort: string[];
  monthsShortWithDay?: string[];
  weekdays: string[];
  weekdaysShort: string[];
  // AM and PM.
  dayPeriods: string[];
  today: string;
  yesterday: string;
  // The language's own ways to write a date and a time (see readPattern).
  date: string;
  time24: string;
  time12: string;
  // The app's languages and the countries, by code.
  languages: Record<string, string>;
  regions: Record<string, string>;
};

// The parts of Intl the app uses that this browser lacks for a language, each with our words, or null where the
// browser has its own.
export type IntlFallback = {
  dates: IntlWords | null;
  numbers: string | null;
  languages: Record<string, string> | null;
  regions: Record<string, string> | null;
};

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

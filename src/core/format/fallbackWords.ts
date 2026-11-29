// A language's date words and languages' names, for browsers that lack them: Chrome and Edge have none for
// Azerbaijani (they write "M02", "Mon", "yesterday", "ru" and numbers the English way) though they say they support
// it. Copied from CLDR, the data Firefox and Safari use. `numbers`: a language whose numbers are written the same way
// (1.234,5).
export type FallbackWords = {
  numbers: string;
  months: string[];
  monthsShort: string[];
  // Monday first.
  weekdays: string[];
  weekdaysShort: string[];
  dayPeriods: [string, string];
  today: string;
  yesterday: string;
  // The language's own way to write a date (see readPattern).
  date: string;
  // The app's languages' names, by code.
  languages: Record<string, string>;
};

export const FALLBACK_WORDS: Record<string, FallbackWords> = {
  az: {
    numbers: 'tr',
    months: [
      'yanvar',
      'fevral',
      'mart',
      'aprel',
      'may',
      'iyun',
      'iyul',
      'avqust',
      'sentyabr',
      'oktyabr',
      'noyabr',
      'dekabr',
    ],
    monthsShort: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'],
    weekdays: ['bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə', 'bazar'],
    weekdaysShort: ['B.E.', 'Ç.A.', 'Ç.', 'C.A.', 'C.', 'Ş.', 'B.'],
    dayPeriods: ['AM', 'PM'],
    today: 'bu gün',
    yesterday: 'dünən',
    date: 'D MMMM YYYY',
    languages: {
      'ar': 'ərəb',
      'az': 'azərbaycan',
      'bn': 'benqal',
      'de': 'alman',
      'en': 'ingilis',
      'es': 'ispan',
      'fr': 'fransız',
      'hi': 'hind',
      'it': 'italyan',
      'ja': 'yapon',
      'ko': 'koreya',
      'pl': 'polyak',
      'pt-BR': 'Braziliya portuqalcası',
      'ru': 'rus',
      'tr': 'türk',
      'uk': 'ukrayna',
      'zh-Hans': 'sadələşmiş çin',
    },
  },
};

const lacking = new Map<string, boolean>();

// The words to use for `language` when this browser lacks its own (it writes a month as "M01"), else null.
export const fallbackWords = (language: string): FallbackWords | null => {
  const words = FALLBACK_WORDS[language];

  if (!words) {
    return null;
  }

  if (!lacking.has(language)) {
    const month = new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(0);

    lacking.set(language, /^M\d+$/.test(month));
  }

  return lacking.get(language) ? words : null;
};

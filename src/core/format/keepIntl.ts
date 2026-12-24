export type KeptIntl = {
  number: (locale: string, options: Intl.NumberFormatOptions) => Intl.NumberFormat;
  // Without a locale: the device's own way.
  date: (locale: string | undefined, options: Intl.DateTimeFormatOptions) => Intl.DateTimeFormat;
};

// Intl's formatters, each made when it is first used and kept: making one takes far longer than writing with it, and
// the very first ones hold up a phone for tens of milliseconds, so none is made before something needs it. A date's
// formatter keeps the time zone it was made in: kept as long as the Format they belong to (see makeFormat).
export const keepIntl = (): KeptIntl => {
  const numbers = new Map<string, Intl.NumberFormat>();
  const dates = new Map<string, Intl.DateTimeFormat>();

  const kept = <T>(map: Map<string, T>, key: string, make: () => T): T => {
    const found = map.get(key) ?? make();

    map.set(key, found);

    return found;
  };

  return {
    number: (locale, options) => (
      kept(numbers, `${locale} ${JSON.stringify(options)}`, () => new Intl.NumberFormat(locale, options))),
    date: (locale, options) => (
      kept(dates, `${locale} ${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(locale, options))),
  };
};

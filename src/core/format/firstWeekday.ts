type WeekLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  // The older name, in browsers from before getWeekInfo.
  weekInfo?: { firstDay: number };
};

// The day a week starts on where `locale` is used (0: Sunday, 1: Monday, … 6: Saturday), for a calendar's columns.
// Monday where the browser can't say (older Firefox versions; anyone can choose another day in Formats).
export const firstWeekday = (locale: string): number => {
  try {
    const found = new Intl.Locale(locale) as WeekLocale;
    const info = found.getWeekInfo?.() ?? found.weekInfo;

    return info ? info.firstDay % 7 : 1;
  } catch {
    return 1;
  }
};

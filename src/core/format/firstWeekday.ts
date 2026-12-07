// Where Intl can't say (Firefox has no week information): the regions whose weeks start on Sunday or Saturday among
// the ones the app's languages are spoken in; the rest start on Monday.
const SUNDAY_REGIONS = new Set(['US', 'CA', 'MX', 'BR', 'JP', 'KR', 'IN', 'BD', 'PH', 'IL', 'SA', 'AE', 'PK', 'CN']);
const SATURDAY_REGIONS = new Set(['EG', 'DZ', 'IQ', 'JO', 'KW', 'LY', 'OM', 'QA', 'SY', 'SD', 'BH', 'AF', 'IR']);

type WeekLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

// The day a week starts on where `locale` is used (0: Sunday, 1: Monday, … 6: Saturday), for a calendar's columns.
export const firstWeekday = (locale: string): number => {
  try {
    const found = new Intl.Locale(locale).maximize() as WeekLocale;
    const info = found.getWeekInfo?.() ?? found.weekInfo;

    if (info) {
      return info.firstDay % 7;
    }

    const region = found.region ?? '';

    if (SUNDAY_REGIONS.has(region)) {
      return 0;
    }

    return SATURDAY_REGIONS.has(region) ? 6 : 1;
  } catch {
    return 1;
  }
};

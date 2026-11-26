// Languages written from right to left, for browsers without Intl.Locale's text info.
const RIGHT_TO_LEFT = new Set(['ar', 'fa', 'he', 'ur']);

type WithTextInfo = Intl.Locale & { getTextInfo?: () => { direction?: string }; textInfo?: { direction?: string } };

// "rtl" for a language written from right to left (Arabic), else "ltr": the page's dir, so the layout mirrors.
export const textDirection = (code: string): 'ltr' | 'rtl' => {
  const locale = new Intl.Locale(code) as WithTextInfo;
  const direction = (locale.getTextInfo?.() ?? locale.textInfo)?.direction;

  if (direction === 'rtl' || direction === 'ltr') {
    return direction;
  }

  return RIGHT_TO_LEFT.has(locale.language) ? 'rtl' : 'ltr';
};

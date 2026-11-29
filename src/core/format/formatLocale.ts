const maximize = (code: string): Intl.Locale | null => {
  try {
    return new Intl.Locale(code).maximize();
  } catch {
    return null;
  }
};

// The locale to write dates and numbers with: the device's own (en-GB, de-AT: its region's order and style) when it
// is the app's language in the same script, else the app's language.
export const formatLocale = (language: string, device = navigator.language): string => {
  const app = maximize(language);
  const own = maximize(device);

  return app && own && app.language === own.language && app.script === own.script ? device : language;
};

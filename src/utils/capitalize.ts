// The first letter as a capital, the language's way ("i" is "İ" in Turkish and Azerbaijani). Names from the browser
// (Intl) come in lower case in many languages: "русский", "today".
export const capitalize = (text: string, language?: string): string => (
  text.charAt(0).toLocaleUpperCase(language) + text.slice(1)
);

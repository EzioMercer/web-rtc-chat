// The language itself of a code with a script or variant: "uz" of "uz-Cyrl", "ku" of "ku-Sorani".
export const baseLanguage = (code: string): string => code.split('-')[0].toLowerCase();

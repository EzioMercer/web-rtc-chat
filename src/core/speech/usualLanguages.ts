import { baseLanguage } from './baseLanguage.ts';
import { USUAL_SHARE } from './config.ts';

// How many texts there are in each language.
export type LanguageCounts = Record<string, number>;

const often = (counts: LanguageCounts): string[] => {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return Object.keys(counts).filter(code => counts[code] >= total * USUAL_SHARE);
};

// The languages usually spoken in a chat: the app's own, and those its texts, or all on this device, are often in.
export const usualLanguages = (own: string, inChat: LanguageCounts, inAll: LanguageCounts): string[] => (
  [...new Set([own, ...often(inChat), ...often(inAll)].map(baseLanguage))]
);

import { baseLanguage } from './baseLanguage.ts';
import { UNUSUAL } from './config.ts';
import type { Chances } from './types.ts';

// Which language it is, by how each sounds and which are usual here (see UNUSUAL).
export const guessLanguage = (chances: Chances, usual: string[]): string | null => {
  const known = new Set(usual.map(baseLanguage));

  const score = ([code, chance]: [string, number]) => chance * (known.has(baseLanguage(code)) ? 1 : UNUSUAL);

  return Object.entries(chances).toSorted((a, b) => score(b) - score(a))[0]?.[0] ?? null;
};

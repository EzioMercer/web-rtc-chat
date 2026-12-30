import { baseLanguage } from './baseLanguage.ts';
import { PREFERRED } from './config.ts';
import type { SpeechModel } from './types.ts';

// The file that writes out `language`; undefined: there is none. One that is on this device already (`have`, by name),
// else the one that has most of the languages usually spoken here, then the one made for the fewest.
export const modelFor = (
  language: string,
  models: SpeechModel[],
  have: ReadonlySet<string>,
  usual: string[] = [],
): SpeechModel | undefined => {
  const base = baseLanguage(language);
  const others = usual.map(baseLanguage).filter(code => code !== base);
  const usable = models.filter(({ languages }) => languages.includes(base));

  const rank = (model: SpeechModel): number[] => [
    have.has(model.name) ? 0 : 1,
    PREFERRED[base] === model.languages.join('-') ? 0 : 1,
    -others.filter(code => model.languages.includes(code)).length,
    model.languages.length,
  ];

  return usable.toSorted((a, b) => {
    const [first, second] = [rank(a), rank(b)];
    const at = first.findIndex((value, i) => value !== second[i]);

    return at < 0 ? 0 : first[at] - second[at];
  })[0];
};

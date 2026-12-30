import { languageName } from '../../../core/i18n/languageName.ts';
import { modelFor } from '../../../core/speech/modelFor.ts';
import type { SpeechModel } from '../../../core/speech/types.ts';
import { plainText } from '../../../utils/plainText.ts';

export type ShownLanguage = { code: string; name: string; model: SpeechModel; here: boolean };

// The languages these files write out, by their names in the language shown, those on this device (`here`, by file)
// apart from the others; only those that have `typed` in their name, in that language or their own.
export const shownLanguages = (
  models: SpeechModel[],
  here: ReadonlySet<string>,
  shown: string,
  typed: string,
): ShownLanguage[] => {
  const collator = new Intl.Collator(shown);
  const asked = plainText(typed.trim());

  return [...new Set(models.flatMap(({ languages }) => languages))]
    .flatMap((code) => {
      const model = modelFor(code, models, here);
      const name = languageName(code, shown);
      const isAsked = [name, languageName(code)].some(one => plainText(one).includes(asked));

      return model && isAsked ? [{ code, name, model, here: here.has(model.name) }] : [];
    })
    .sort((a, b) => collator.compare(a.name, b.name));
};

import { useCallback } from 'react';
import { translate } from '../core/i18n/translate.ts';
import type { TextKey, TextRef, TextValues, Translate } from '../core/i18n/types.ts';
import { useAppSelector } from '../store/useAppSelector.ts';

// `t`, which turns a key of src/locales/en.json into text in the language shown. A component using it is drawn
// again when the language changes.
export const useT = (): Translate => {
  const language = useAppSelector(state => state.app.language);

  return useCallback(
    (key: TextKey | TextRef, values?: TextValues) => (
      typeof key === 'string' ? translate(language, key, values) : translate(language, key.key, key.values)
    ),
    [language],
  ) as Translate;
};

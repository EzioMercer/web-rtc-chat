import { useCallback } from 'react';
import { translate } from '../core/i18n/translate.ts';
import type { TextKey, TextRef, TextValues, Translate } from '../core/i18n/types.ts';
import { useFormat } from './useFormat.ts';

// `t`, which turns a key of src/locales/en.json into text in the language shown, its numbers, sizes and times written
// as this device's formats say. A component using it is drawn again when the language or the formats change.
export const useT = (): Translate => {
  const format = useFormat();

  return useCallback(
    (key: TextKey | TextRef, values?: TextValues) => (
      typeof key === 'string'
        ? translate(format.language, key, values, format)
        : translate(format.language, key.key, key.values, format)
    ),
    [format],
  ) as Translate;
};

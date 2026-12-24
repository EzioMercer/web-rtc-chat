import { useContext } from 'react';
import type { Translate } from '../core/i18n/types.ts';
import { FormatContext } from './FormatContext.ts';

// `t`, which turns a key of src/locales/en.json into text in the language shown, its numbers, sizes and times written
// as this device's formats say: the one the page shares (see FormatProvider). A component using it is drawn again when
// the language or the formats change.
export const useT = (): Translate => {
  const shared = useContext(FormatContext);

  if (!shared) {
    throw new Error('useT outside FormatProvider');
  }

  return shared.t;
};

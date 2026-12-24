import { useContext } from 'react';
import type { Format } from '../core/format/types.ts';
import { FormatContext } from './FormatContext.ts';

// How this device writes numbers, sizes, durations, times and dates (see makeFormat): the one Format the page shares
// (see FormatProvider). A component using it is drawn again when the language, the formats or the time zone change.
export const useFormat = (): Format => {
  const shared = useContext(FormatContext);

  if (!shared) {
    throw new Error('useFormat outside FormatProvider');
  }

  return shared.format;
};

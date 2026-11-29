import { useMemo } from 'react';
import { makeFormat } from '../core/format/makeFormat.ts';
import type { Format } from '../core/format/types.ts';
import { useAppSelector } from '../store/useAppSelector.ts';

// How this device writes numbers, sizes, durations, times and dates (see makeFormat). A component using it is drawn
// again when the language or the formats change.
export const useFormat = (): Format => {
  const language = useAppSelector(state => state.app.language);
  const formats = useAppSelector(state => state.settings.formats);

  return useMemo(() => makeFormat(language, formats), [language, formats]);
};

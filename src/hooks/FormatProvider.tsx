import { useState, type ReactNode } from 'react';
import { makeFormat } from '../core/format/makeFormat.ts';
import { translate } from '../core/i18n/translate.ts';
import type { TextKey, TextRef, TextValues, Translate } from '../core/i18n/types.ts';
import { useAppSelector } from '../store/useAppSelector.ts';
import { FormatContext } from './FormatContext.ts';
import { useTimeZone } from './useTimeZone.ts';

// Makes the device's formats and `t` once for everything on the page (see useFormat, useT), instead of a set in each
// component: new ones when the language, the formats or the device's time zone change, which draws all that uses them
// again at once.
export const FormatProvider = ({ children }: { children: ReactNode }) => {
  const language = useAppSelector(state => state.app.language);
  const formats = useAppSelector(state => state.settings.formats);
  const zone = useTimeZone();
  const [made, setMade] = useState(() => ({ language, formats, zone, format: makeFormat(language, formats) }));
  let { format } = made;

  if (made.language !== language || made.formats !== formats || made.zone !== zone) {
    format = makeFormat(language, formats);
    setMade({ language, formats, zone, format });
  }

  const t = ((key: TextKey | TextRef, values?: TextValues) => (
    typeof key === 'string'
      ? translate(format.language, key, values, format)
      : translate(format.language, key.key, key.values, format)
  )) as Translate;

  return <FormatContext value={{ format, t }}>{children}</FormatContext>;
};

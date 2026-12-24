import { createContext } from 'react';
import type { Format } from '../core/format/types.ts';
import type { Translate } from '../core/i18n/types.ts';

// How this device writes, and the text in the language shown, made once for the whole page (see FormatProvider).
export const FormatContext = createContext<{ format: Format; t: Translate } | null>(null);

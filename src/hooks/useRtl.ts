import { textDirection } from '../core/i18n/textDirection.ts';
import { useFormat } from './useFormat.ts';

// Whether the language shown is written from right to left, so gestures that go "back" (swipes, slides) mirror too.
export const useRtl = (): boolean => textDirection(useFormat().language) === 'rtl';

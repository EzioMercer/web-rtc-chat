import { textDirection } from '../core/i18n/textDirection.ts';
import { useAppSelector } from '../store/useAppSelector.ts';

// Whether the language shown is written from right to left, so gestures that go "back" (swipes, slides) mirror too.
export const useRtl = (): boolean => textDirection(useAppSelector(state => state.app.language)) === 'rtl';

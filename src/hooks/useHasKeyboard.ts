import { useSyncExternalStore } from 'react';
import { hasKeyboard } from '../utils/hasKeyboard.ts';
import { keyboardQuery } from '../utils/keyboardQuery.ts';

const watch = (listener: () => void) => {
  keyboardQuery.addEventListener('change', listener);

  return () => keyboardQuery.removeEventListener('change', listener);
};

// Whether the device has a real keyboard (see hasKeyboard), for what is drawn: it changes at once when a mouse is
// plugged into a tablet, and React Compiler never keeps an old answer.
export const useHasKeyboard = () => useSyncExternalStore(watch, hasKeyboard);

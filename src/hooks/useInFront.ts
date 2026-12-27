import { useSyncExternalStore } from 'react';
import { isInFront } from '../utils/isInFront.ts';

const watch = (listener: () => void) => {
  window.addEventListener('focus', listener);
  window.addEventListener('blur', listener);
  document.addEventListener('visibilitychange', listener);

  return () => {
    window.removeEventListener('focus', listener);
    window.removeEventListener('blur', listener);
    document.removeEventListener('visibilitychange', listener);
  };
};

// Whether the user is in the app (see isInFront), for what is drawn.
export const useInFront = () => useSyncExternalStore(watch, isInFront);

import { useSyncExternalStore } from 'react';

const dark = window.matchMedia('(prefers-color-scheme: dark)');

const watch = (listener: () => void) => {
  dark.addEventListener('change', listener);

  return () => dark.removeEventListener('change', listener);
};

// Whether the device is set to dark mode (the app itself is always dark): what follows the device, like the real
// map, changes with it at once.
export const useDarkDevice = () => useSyncExternalStore(watch, () => dark.matches);

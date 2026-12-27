import { useSyncExternalStore } from 'react';

// As in Messenger.module.css: phones, and windows no wider than one for the size of the text.
const narrowQuery = window.matchMedia('(max-width: 45rem)');

const watch = (listener: () => void) => {
  narrowQuery.addEventListener('change', listener);

  return () => narrowQuery.removeEventListener('change', listener);
};

// Whether the chat list and the open chat take turns filling the screen, instead of being side by side.
export const useNarrow = () => useSyncExternalStore(watch, () => narrowQuery.matches);

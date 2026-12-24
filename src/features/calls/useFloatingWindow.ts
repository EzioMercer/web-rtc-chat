import { useSyncExternalStore } from 'react';
import { useStore } from 'react-redux';
import { floatingWindow } from '../../core/floating/floatingWindow.ts';
import type { RootState } from '../../store/store.ts';

// The floating window to draw in, while it is open. It lives outside the store, which says when it comes and goes
// (`call.floating`).
export const useFloatingWindow = (): Window | null => {
  const store = useStore<RootState>();

  return useSyncExternalStore(store.subscribe, floatingWindow);
};

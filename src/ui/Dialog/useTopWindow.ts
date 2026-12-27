import { useSyncExternalStore } from 'react';
import { openWindows } from './openWindows.ts';

// The window on top of the others (see openWindows), null while none is open.
export const useTopWindow = () => useSyncExternalStore(openWindows.watch, openWindows.top);

import { floating } from './state.ts';

// The floating window to draw in, while one is open.
export const floatingWindow = (): Window | null => floating.window;

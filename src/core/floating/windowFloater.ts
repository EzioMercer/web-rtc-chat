import type { WindowFloater } from './types.ts';

// The browser's own maker of floating windows, where it has one.
export const windowFloater = (): WindowFloater | undefined => (
  (window as Window & { documentPictureInPicture?: WindowFloater }).documentPictureInPicture
);

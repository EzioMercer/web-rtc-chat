import { FloatKind } from './types.ts';
import { windowFloater } from './windowFloater.ts';

// What this browser can float over other programs.
export const floatKind = (): FloatKind => {
  if (windowFloater()) {
    return FloatKind.Window;
  }

  return document.pictureInPictureEnabled ? FloatKind.Video : FloatKind.None;
};

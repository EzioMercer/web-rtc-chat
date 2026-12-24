import { floating } from './state.ts';

// Closes the floating window, if it is open.
export const closeFloat = () => {
  floating.window?.close();

  if (floating.video && document.pictureInPictureElement === floating.video) {
    void document.exitPictureInPicture().catch(() => undefined);
  }
};

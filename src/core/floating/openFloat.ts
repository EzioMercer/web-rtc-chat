import { FLOAT_SIZE } from './config.ts';
import { dressWindow } from './dressWindow.ts';
import { floating } from './state.ts';
import { windowFloater } from './windowFloater.ts';

// Opens the floating window: ours, or where it can only be a video, the browser's own around that. It fails without a
// click just before, unless the browser asked for it (see useAutoFloat). `onClose`: once it is gone, whoever closed it.
export const openFloat = async (onClose: () => void) => {
  const floater = windowFloater();

  if (!floater) {
    if (!floating.video) {
      throw new Error('No video to float');
    }

    floating.video.addEventListener('leavepictureinpicture', onClose, { once: true });

    try {
      await floating.video.requestPictureInPicture();
    } catch (err) {
      floating.video?.removeEventListener('leavepictureinpicture', onClose);
      throw err;
    }

    return;
  }

  const opened = await floater.requestWindow(FLOAT_SIZE);

  dressWindow(opened);
  floating.window = opened;
  opened.addEventListener('pagehide', () => {
    // Not when another one took its place.
    if (floating.window === opened) {
      floating.window = null;
      onClose();
    }
  });
};

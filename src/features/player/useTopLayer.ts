import { useLayoutEffect, type RefObject } from 'react';
import { useBackToClose } from '../../hooks/useBackToClose.ts';

// Where the browser has no full screen for anything but its own player (iPhone), `ref`'s element fills the app's window
// instead while `full` (see useFullScreen): over everything, also from inside a list that cuts off what sticks out of
// it (the browser's popover), without leaving its place, so what plays plays on. Going back closes it.
export const useTopLayer = (ref: RefObject<HTMLElement | null>, full: boolean, onBack: () => void) => {
  useLayoutEffect(() => {
    const element = ref.current;

    if (!full || !element || element.ownerDocument.fullscreenElement === element) {
      return undefined;
    }

    element.popover = 'manual';
    element.showPopover();

    return () => {
      element.hidePopover();
      element.popover = null;
    };
  }, [ref, full]);

  useBackToClose(full, onBack);
};

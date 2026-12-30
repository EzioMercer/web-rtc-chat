import { useEffect, useState, type RefObject } from 'react';

// Full screen for `ref`'s element, in whichever window it is drawn. Where the browser has no full screen for it
// (iPhone), `full` still turns on, and the element fills the window instead (with CSS, or as useTopLayer does).
export const useFullScreen = (ref: RefObject<HTMLElement | null>) => {
  const [full, setFull] = useState(false);

  useEffect(() => {
    const element = ref.current;
    const page = element?.ownerDocument;

    if (!element || !page) {
      return undefined;
    }

    // Leaving full screen with Esc or the browser's own controls.
    const onChange = () => setFull(page.fullscreenElement === element);

    page.addEventListener('fullscreenchange', onChange);

    return () => {
      page.removeEventListener('fullscreenchange', onChange);

      if (page.fullscreenElement === element) {
        void page.exitFullscreen().catch(() => undefined);
      }
    };
  }, [ref]);

  const toggleFull = () => {
    const element = ref.current;
    const page = element?.ownerDocument;

    if (page?.fullscreenElement) {
      void page.exitFullscreen().catch(() => undefined);
    } else if (full || !element?.requestFullscreen) {
      setFull(!full);
    } else {
      element.requestFullscreen().catch(() => setFull(true));
    }
  };

  return { full, toggleFull };
};

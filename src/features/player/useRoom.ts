import { useEffect, useState, type RefObject } from 'react';

// The browser's usual text size (px).
const USUAL = 16;

// How big `ref`'s element is, as it changes, in pixels at the usual text size: with bigger text the same buttons need
// more room.
export const useRoom = (ref: RefObject<HTMLElement | null>) => {
  const [room, setRoom] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const element = ref.current;
    const page = element?.ownerDocument;
    const view = page?.defaultView;

    if (!element || !page || !view) {
      return undefined;
    }

    // Its own window's: a player can be in another tab.
    const observer = new view.ResizeObserver(() => {
      const scale = USUAL / Number.parseFloat(view.getComputedStyle(page.documentElement).fontSize);

      setRoom({ w: element.clientWidth * scale, h: element.clientHeight * scale });
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [ref]);

  return room;
};

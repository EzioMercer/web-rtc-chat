import { useEffect, useState, type RefObject } from 'react';

// The size (px) of `ref`'s element, as it changes: full screen, a phone turned, a window made smaller.
export const useBoxSize = (ref: RefObject<HTMLElement | null>) => {
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() => setSize({ w: element.clientWidth, h: element.clientHeight }));

    observer.observe(element);

    return () => observer.disconnect();
  }, [ref]);

  return size;
};

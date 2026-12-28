import { useEffect, useEffectEvent, useLayoutEffect, useRef, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { firstBelow } from '../../../utils/firstBelow.ts';
import { holdInView, type Held } from '../../../utils/holdInView.ts';
import { scrollParent } from '../../../utils/scrollParent.ts';

// What is on screen of a list in a window stays where it is while the list grows or is cut above it, whatever `drawn`
// is drawn of it (by hand: Safari has no scroll anchoring, so the list turns it off everywhere). A list whose start
// shows is left as it is: something new at its start is to be seen. `newest`: its start is drawn. Gives what draws
// another part of the list: at once, so nothing can be scrolled between its measuring and its drawing (`toStart`: then
// goes to the first month's name, with the focus).
export const useShelfScroll = (listRef: RefObject<HTMLElement | null>, newest: boolean, drawn: unknown) => {
  // While another part is drawn.
  const drawing = useRef<{ toStart: boolean } | null>(null);
  // The first line in view after the last drawing or scroll (null: the list's start shows), how far the window was
  // scrolled, and how high the list was.
  const before = useRef<{ held: Held | null; top: number; height: number }>({ held: null, top: 0, height: 0 });

  const remember = (list: HTMLElement, box: Element) => {
    const { top } = box.getBoundingClientRect();
    const element = newest && list.getBoundingClientRect().top >= top
      ? undefined
      : firstBelow(list.querySelectorAll('[data-item]'), top);

    before.current = {
      held: element ? { element, top: element.getBoundingClientRect().top - top } : null,
      top: box.scrollTop,
      height: list.offsetHeight,
    };
  };

  const settle = (scrolled: boolean) => {
    const list = listRef.current;
    const box = list && scrollParent(list);

    if (!list || !box) {
      return;
    }

    const start = drawing.current?.toStart ? list.querySelector('section') : null;

    if (start) {
      start.scrollIntoView({ block: 'start' });
      start.querySelector('button')?.focus({ preventScroll: true });
    } else if (!scrolled || list.offsetHeight !== before.current.height) {
      holdInView(box, before.current, drawing.current !== null || list.offsetHeight < before.current.height);
    }

    remember(list, box);
  };

  const onDrawn = useEffectEvent(settle);

  useLayoutEffect(() => onDrawn(false), [drawn]);

  useEffect(() => {
    const list = listRef.current;
    const box = list && scrollParent(list);

    if (!list || !box) {
      return undefined;
    }

    const onScroll = () => onDrawn(true);

    // Told before what changed its size is drawn, so nothing shows out of place.
    const observer = new ResizeObserver(() => onDrawn(false));

    box.addEventListener('scroll', onScroll, { passive: true });
    observer.observe(list);

    return () => {
      box.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [listRef]);

  return (draw: () => void, toStart = false) => {
    settle(true);
    drawing.current = { toStart };
    flushSync(draw);
    drawing.current = null;
  };
};

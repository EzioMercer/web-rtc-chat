import { type PointerEvent, useRef, useState } from 'react';
import { SWIPE_AWAY_PX, SWIPE_DECIDE_PX } from '../config.ts';

type Start = { x: number; y: number; pointer: number; sideways: boolean | null; far: number };

// Swiping the banner up or to either side takes it away: it follows the finger, and slides back when let go too soon
// (down it doesn't move). It is moved straight from the finger's moves by two values its style reads, `--x` and `--y`;
// let go far enough, it goes on the same way until it is out of the screen.
export const useSwipeAway = (onAway: () => void) => {
  const ref = useRef<HTMLElement>(null);
  const start = useRef<Start | null>(null);
  // A swipe just ended: the click the browser may send afterwards isn't a tap.
  const swiped = useRef(false);
  const [swiping, setSwiping] = useState(false);

  const moveTo = (x: string, y: string) => {
    ref.current?.style.setProperty('--x', x);
    ref.current?.style.setProperty('--y', y);
  };

  const down = (e: PointerEvent) => {
    swiped.current = false;
    start.current = e.pointerType !== 'mouse' && e.isPrimary
      ? { x: e.clientX, y: e.clientY, pointer: e.pointerId, sideways: null, far: 0 }
      : null;
  };

  const move = (e: PointerEvent) => {
    const from = start.current;

    if (!from || e.pointerId !== from.pointer) {
      return;
    }

    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;

    if (from.sideways === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DECIDE_PX) {
        return;
      }

      from.sideways = Math.abs(dx) > Math.abs(dy);
      swiped.current = true;
      setSwiping(true);

      // The rest of the swipe comes here even if the finger leaves the banner.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        // A pointer the browser doesn't know (already lifted): it still follows while it stays on the banner.
        console.warn('Swipe without pointer capture', err);
      }
    }

    from.far = from.sideways ? dx : Math.min(0, dy);
    moveTo(from.sideways ? `${from.far}px` : '0px', from.sideways ? '0px' : `${from.far}px`);
  };

  const end = (away: boolean) => {
    const from = start.current;

    start.current = null;
    setSwiping(false);

    if (!from || from.sideways === null) {
      return;
    }

    if (!away || Math.abs(from.far) < SWIPE_AWAY_PX) {
      moveTo('0px', '0px');

      return;
    }

    if (from.sideways) {
      moveTo(from.far < 0 ? '-100vw' : '100vw', '0px');
      ref.current?.style.setProperty('--away', '0px');
    }

    onAway();
  };

  return {
    ref,
    swiping,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: () => end(true),
      onPointerCancel: () => end(false),
    },
    // Whether the click that follows was the end of a swipe (and must not open the chat).
    justSwiped: () => swiped.current,
  };
};

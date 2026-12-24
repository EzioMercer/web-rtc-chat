import { useEffect, useRef, type PointerEvent } from 'react';

// Holding a file, voice or video message or location this long opens its menu, and holding the line beside a bubble
// starts selecting messages...
const HOLD_MS = 500;
// ...unless the finger moved this far (px): then it is scrolling.
const HOLD_SLOP = 10;

// A long press with a finger. `wasHeld` says once that it came to its end: the click that follows the finger lifting
// must not also play or open what was held.
export const useHold = () => {
  // The press under way: its timer and where it started.
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);

  const end = () => {
    if (hold.current) {
      window.clearTimeout(hold.current.timer);
      hold.current = null;
    }
  };

  useEffect(() => () => window.clearTimeout(hold.current?.timer), []);

  return {
    // A new press begins: what was held before it no longer counts (a phone may send no click after a long press).
    reset: () => {
      end();
      held.current = false;
    },
    // `onHeld` once it has been held long enough without moving. A mouse has its right button instead.
    start: (e: PointerEvent, onHeld: () => void) => {
      if (e.pointerType === 'mouse') {
        return;
      }

      const timer = window.setTimeout(() => {
        hold.current = null;
        held.current = true;
        onHeld();
      }, HOLD_MS);

      hold.current = { timer, x: e.clientX, y: e.clientY };
    },
    move: (e: PointerEvent) => {
      const from = hold.current;

      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > HOLD_SLOP) {
        end();
      }
    },
    end,
    wasHeld: () => {
      const was = held.current;

      held.current = false;

      return was;
    },
  };
};

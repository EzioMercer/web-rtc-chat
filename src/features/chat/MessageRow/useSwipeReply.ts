import { type PointerEvent, useRef, useState } from 'react';
import { useRtl } from '../../../hooks/useRtl.ts';

// A finger moved this far (px) decides between a swipe (sideways) and scrolling (up or down).
const DECIDE_PX = 10;
// The bubble follows the finger to the left this far at most...
const MAX_PX = 72;
// ...and let go past this point, it answers the message.
const REPLY_PX = 56;
// A short buzz when it goes past that point, where the phone can (ms).
const BUZZ_MS = 12;

type Start = { x: number; y: number; pointer: number; swiping: boolean; offset: number };

// Swiping a message to the left on a touch screen answers it, as in other messengers (to the right in a right-to-left
// language): the bubble follows the finger and the reply arrow shows behind it. Up and down still scrolls the chat.
// The bubble (`ref`) is moved straight from the finger's moves, by two values its style reads: `--swipe`, how far (px,
// negative to the left), and `--swiped`, how close it is to answering (0-1). It is drawn again only when a swipe
// starts, passes the point where letting go answers (`swipe.ready`) and ends (`swipe` is null).
export const useSwipeReply = (onReply: () => void) => {
  // Offsets are counted towards the start of the line (left, or right in a right-to-left language), then turned round.
  const sign = useRtl() ? -1 : 1;
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<Start | null>(null);
  const [swipe, setSwipe] = useState<{ ready: boolean } | null>(null);
  // A swipe just ended: the click the browser may send afterwards isn't a tap.
  const swiped = useRef(false);

  // A new press begins (a phone may send no click after a swipe).
  const reset = () => {
    swiped.current = false;
  };

  const down = (e: PointerEvent, allowed: boolean) => {
    start.current = allowed && e.pointerType !== 'mouse' && e.isPrimary
      ? { x: e.clientX, y: e.clientY, pointer: e.pointerId, swiping: false, offset: 0 }
      : null;
  };

  // Returns whether this move is part of a swipe (then it isn't a long press either).
  const move = (e: PointerEvent) => {
    const from = start.current;

    if (!from || e.pointerId !== from.pointer) {
      return false;
    }

    const dx = (e.clientX - from.x) * sign;
    const dy = e.clientY - from.y;

    if (!from.swiping) {
      if (Math.abs(dy) > DECIDE_PX && Math.abs(dy) >= Math.abs(dx)) {
        start.current = null;

        return false;
      }

      if (dx > -DECIDE_PX || Math.abs(dx) <= Math.abs(dy)) {
        return false;
      }

      from.swiping = true;
      setSwipe({ ready: false });

      // The rest of the swipe comes here even if the finger leaves the bubble.
      try {
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      } catch (err) {
        // A pointer the browser doesn't know (already lifted): it still follows while it stays on the bubble.
        console.warn('Swipe without pointer capture', err);
      }
    }

    const offset = Math.max(-MAX_PX, Math.min(0, dx));
    const ready = offset <= -REPLY_PX;

    if (ready !== (from.offset <= -REPLY_PX)) {
      setSwipe({ ready });

      if (ready) {
        navigator.vibrate?.(BUZZ_MS);
      }
    }

    from.offset = offset;
    ref.current?.style.setProperty('--swipe', `${offset * sign}px`);
    ref.current?.style.setProperty('--swiped', String(Math.min(1, -offset / REPLY_PX)));

    return true;
  };

  const up = () => {
    const from = start.current;

    start.current = null;

    if (!from?.swiping) {
      return;
    }

    swiped.current = true;

    if (from.offset <= -REPLY_PX) {
      onReply();
    }

    setSwipe(null);
  };

  const cancel = () => {
    start.current = null;
    setSwipe(null);
  };

  // Whether the click that follows was the end of a swipe (and must not open the menu or a file).
  const justSwiped = () => {
    const was = swiped.current;

    swiped.current = false;

    return was;
  };

  return { ref, swipe, reset, down, move, up, cancel, justSwiped };
};

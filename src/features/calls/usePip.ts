import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

type Drag = { x: number; y: number; startX: number; startY: number; freeW: number; freeH: number; moved: boolean };

// Moving the finger less than this is a tap, not a drag.
const TAP_PX = 8;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

// Space kept free around the small picture, in px.
const MARGIN = 10;

// How far an arrow key moves it, as a share of the free space.
const KEY_STEP = 0.25;

// The mark of the box that moves, when the handlers are on something inside it (which leaves it room for a button).
const BOX = 'data-pip';

const boxOf = (element: HTMLElement) => element.closest<HTMLElement>(`[${BOX}]`) ?? element;

type Options = {
  onTap: () => void;
  // Kept free at the bottom of its place (px): where the buttons float in full screen.
  bottom?: number;
  // Where it sits at first (see `pos`).
  start?: { x: number; y: number };
};

// A small picture to drag anywhere inside the element it is in; a tap (no drag) calls `onTap`. By keyboard: the arrow
// keys, Enter or Space.
export const usePip = ({ onTap, bottom = MARGIN, start = { x: 1, y: 1 } }: Options) => {
  // Where it sits, from 0 (left/top) to 1 (right/bottom) of the free space.
  const [pos, setPos] = useState(start);
  const drag = useRef<Drag | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const element = boxOf(e.currentTarget);
    const box = element.getBoundingClientRect();
    const area = element.parentElement?.getBoundingClientRect();

    if (!area) {
      return;
    }

    drag.current = {
      x: e.clientX,
      y: e.clientY,
      startX: pos.x,
      startY: pos.y,
      freeW: Math.max(area.width - 2 * MARGIN - box.width, 1),
      freeH: Math.max(area.height - MARGIN - bottom - box.height, 1),
      moved: false,
    };
    // Last: it fails for a tap made by a screen reader, which is still one.
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;

    if (!d) {
      return;
    }

    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;

    d.moved = d.moved || Math.hypot(dx, dy) > TAP_PX;

    if (d.moved) {
      setPos({ x: clamp(d.startX + dx / d.freeW), y: clamp(d.startY + dy / d.freeH) });
    }
  };

  const onPointerUp = () => {
    const tapped = drag.current && !drag.current.moved;

    drag.current = null;

    if (tapped) {
      onTap();
    }
  };

  const onPointerCancel = () => {
    drag.current = null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = {
      ArrowLeft: { x: -KEY_STEP, y: 0 },
      ArrowRight: { x: KEY_STEP, y: 0 },
      ArrowUp: { x: 0, y: -KEY_STEP },
      ArrowDown: { x: 0, y: KEY_STEP },
    }[e.key];

    if (step) {
      e.preventDefault();
      setPos(({ x, y }) => ({ x: clamp(x + step.x), y: clamp(y + step.y) }));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onTap();
    }
  };

  const style = {
    left: `calc(${MARGIN}px + (100% - ${2 * MARGIN}px) * ${pos.x})`,
    top: `calc(${MARGIN}px + (100% - ${MARGIN + bottom}px) * ${pos.y})`,
    transform: `translate(${-pos.x * 100}%, ${-pos.y * 100}%)`,
  };

  return {
    style,
    box: { [BOX]: true },
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown },
  };
};

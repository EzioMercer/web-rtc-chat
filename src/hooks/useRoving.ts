import { useEffect, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import { nextByArrow } from '../utils/nextByArrow.ts';
import { useRtl } from './useRtl.ts';

// The one that Tab stops at becomes `to`; without one, it stays where it was, else it is the current one or the first.
const settle = (items: HTMLElement[], to?: HTMLElement) => {
  const stop = to
    ?? items.find(item => item.tabIndex === 0)
    ?? items.find(item => item.hasAttribute('aria-current'))
    ?? items[0];

  items.forEach((item) => {
    item.tabIndex = item === stop ? 0 : -1;
  });
};

// Many buttons beside and under each other (every emoji, a month's days) as one Tab stop: Tab comes to the last one
// used and goes on past them all, arrows, Home and End move between them (see nextByArrow). `selector`: which of the
// element's buttons, drawn with tabIndex -1. The handlers go on the same element.
export const useRoving = (ref: RefObject<HTMLElement | null>, selector: string) => {
  const rtl = useRtl();

  const items = () => [...ref.current?.querySelectorAll<HTMLElement>(selector) ?? []]
    .filter(item => !item.matches(':disabled'));

  // After every drawing: the one it was may be gone.
  useEffect(() => settle(items()));

  return {
    onFocus: (e: FocusEvent) => {
      const all = items();
      const to = all.find(item => item === e.target);

      if (to) {
        settle(all, to);
      }
    },
    onKeyDown: (e: KeyboardEvent) => {
      const all = items();
      const from = all.findIndex(item => item === e.target);
      const next = from < 0 || e.altKey || e.ctrlKey || e.metaKey
        ? null
        : nextByArrow(all.map(item => item.getBoundingClientRect()), from, e.key, rtl);

      if (next !== null) {
        e.preventDefault();
        all[next]?.focus();
      }
    },
  };
};

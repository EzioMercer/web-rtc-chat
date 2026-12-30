import { useEffect, useEffectEvent, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useRtl } from '../../hooks/useRtl.ts';
import { giveFocusBack } from '../../utils/giveFocusBack.ts';
import { nextByArrow } from '../../utils/nextByArrow.ts';
import styles from './Menu.module.css';
import { placeMenu } from './placeMenu.ts';

type Props = {
  // What it is for, for screen readers.
  label: string;
  // What it belongs to: it opens under or above it, and a press on that is its own (it closes the menu itself).
  anchor: () => HTMLElement | null;
  // Where that was pressed, if the menu must stay clear of the finger there (see placeMenu).
  at?: { x: number; y: number };
  // On the side the text ends, rather than where it starts.
  end?: boolean;
  onClose: () => void;
  // MenuItems, and other buttons with a menu item's role in a role="group".
  children: ReactNode;
};

// What can be chosen, in order.
const itemsOf = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')];

// A small menu: drawn over everything, with the focus in it: arrows, Home, End and a first letter move it, Escape, Tab
// or a press elsewhere closes it, and the focus goes back to where it was. It is up to each item to close it.
export const Menu = ({ label, anchor, at, end = false, onClose, children }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const rtl = useRtl();

  // Beside its anchor, also as that scrolls or the window changes (a phone's keyboard closing).
  const place = useEffectEvent(() => {
    const menu = ref.current;
    const to = anchor();

    if (!menu || !to) {
      return;
    }

    menu.style.maxHeight = '';

    const box = to.getBoundingClientRect();
    const view = menu.ownerDocument.defaultView ?? window;
    const { offsetLeft: left, offsetTop: top, width, height } = view.visualViewport ?? {
      offsetLeft: 0,
      offsetTop: 0,
      width: view.innerWidth,
      height: view.innerHeight,
    };
    const spot = placeMenu({
      anchor: box,
      at: at ?? null,
      size: { width: menu.offsetWidth, height: menu.offsetHeight },
      view: { left, top, right: left + width, bottom: top + height },
      toRight: end !== rtl,
    });

    menu.style.maxHeight = `${spot.height}px`;
    menu.style.left = `${spot.left}px`;
    menu.style.top = `${spot.top}px`;
  });

  useLayoutEffect(() => {
    const menu = ref.current;

    if (!menu) {
      return undefined;
    }

    const page = menu.ownerDocument;
    const before = page.activeElement;

    menu.showPopover();
    place();

    // The first action, not what stands in a group above them (a reaction, which Enter pressed twice would send).
    const items = itemsOf(menu);

    (items.find(item => !item.closest('[role="group"]')) ?? items[0])?.focus({ preventScroll: true });

    return () => {
      if (menu.contains(page.activeElement)) {
        giveFocusBack(before);
      }

      menu.hidePopover();
    };
  }, []);

  const pressed = useEffectEvent((e: PointerEvent) => {
    const target = e.target as Node;

    if (!ref.current?.contains(target) && !anchor()?.contains(target)) {
      onClose();
    }
  });

  useEffect(() => {
    // Its own page: a player's menu can be in another tab.
    const page = ref.current?.ownerDocument ?? document;
    const view = page.defaultView ?? window;

    // Before anything on the page can stop it.
    const onDown = (e: PointerEvent) => pressed(e);

    const onMove = (e: Event) => {
      if (e.target !== ref.current) {
        place();
      }
    };

    page.addEventListener('pointerdown', onDown, true);
    page.addEventListener('scroll', onMove, true);
    view.visualViewport?.addEventListener('resize', onMove);
    view.addEventListener('resize', onMove);

    return () => {
      page.removeEventListener('pointerdown', onDown, true);
      page.removeEventListener('scroll', onMove, true);
      view.visualViewport?.removeEventListener('resize', onMove);
      view.removeEventListener('resize', onMove);
    };
  }, []);

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // The page's own keys (Escape ends a selection) wait while a menu is open.
    e.stopPropagation();

    if (e.key === 'Escape' || e.key === 'Tab') {
      // Tab goes on from what the focus goes back to.
      if (e.key === 'Escape') {
        e.preventDefault();
      }

      onClose();

      return;
    }

    const items = itemsOf(e.currentTarget);
    const from = items.indexOf(e.currentTarget.ownerDocument.activeElement as HTMLElement);
    const letter = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
    let next: number | null;

    if (letter) {
      const typed = e.key.toLocaleLowerCase();

      const starts = (item: HTMLElement) => item.textContent?.trim().toLocaleLowerCase().startsWith(typed);

      const after = [...items.slice(from + 1), ...items.slice(0, from + 1)].find(starts);

      next = after ? items.indexOf(after) : null;
    } else {
      next = nextByArrow(items.map(item => item.getBoundingClientRect()), from, e.key, rtl);

      // Round and round.
      if (next === null && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        next = e.key === 'ArrowDown' ? 0 : items.length - 1;
      }
    }

    if (next !== null) {
      e.preventDefault();
      items[next]?.focus();
    }
  };

  return (
    <div
      ref={ref}
      className={styles.menu}
      popover="manual"
      role="menu"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={keyDown}
      onClick={e => e.stopPropagation()}
      onPointerDown={e => e.stopPropagation()}
    >
      {children}
    </div>
  );
};

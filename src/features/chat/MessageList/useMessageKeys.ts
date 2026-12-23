import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { useHasKeyboard } from '../../../hooks/useHasKeyboard.ts';
import { messagesIn, setTabStops } from './tabStops.ts';

// Something of its own that uses these keys.
const OWN_KEYS = 'input, textarea, select, video, audio, [role="slider"]';

type Actions = {
  // Enter, Space or the keyboard's menu key on a message.
  onOpen: (id: string) => void;
};

// The messages by keyboard: Tab comes to the newest one, or the one it was at last, then to the links and buttons in
// it, and goes on past the list (see setTabStops); up, down, Home and End go from message to message. On a phone the
// screen reader does all of that itself, and a message that could be focused would take it from the text field at every
// tap, closing the keyboard.
export const useMessageKeys = (listRef: RefObject<HTMLElement | null>, { onOpen }: Actions) => {
  const keyboard = useHasKeyboard();
  // The message the focus was in at last, and where that is in the list.
  const last = useRef<{ message: HTMLElement; index: number } | null>(null);

  useEffect(() => {
    const list = listRef.current;

    if (!keyboard || !list) {
      return undefined;
    }

    const settle = () => {
      const was = last.current;

      setTabStops(list, was?.message ?? null);

      if (!was) {
        return;
      }

      const messages = messagesIn(list);

      if (was.message.isConnected) {
        was.index = messages.indexOf(was.message);

        return;
      }

      last.current = null;

      // Deleted with the focus in it: the focus goes to the one that took its place, not back to the top of the page.
      if (document.activeElement === document.body) {
        messages[Math.min(was.index, messages.length - 1)]?.focus({ preventScroll: true });
      }
    };

    // The browser's own events: React's don't come while it takes a window away, which gives the focus back here.
    const onFocus = (e: FocusEvent) => {
      const message = (e.target as Element).closest<HTMLElement>('[data-id]');

      if (message && message !== last.current?.message) {
        last.current = { message, index: messagesIn(list).indexOf(message) };
        setTabStops(list, message);
      }
    };

    settle();
    list.addEventListener('focusin', onFocus);

    const drawn = new MutationObserver(settle);

    drawn.observe(list, { childList: true, subtree: true });

    return () => {
      drawn.disconnect();
      list.removeEventListener('focusin', onFocus);
    };
  }, [listRef, keyboard]);

  return {
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const target = e.target as HTMLElement;
      const message = target.closest<HTMLElement>('[data-id]');

      if (!message || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || target.closest(OWN_KEYS)) {
        return;
      }

      const menu = e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);

      if (menu || (target === message && (e.key === 'Enter' || e.key === ' '))) {
        e.preventDefault();
        onOpen(message.dataset.id ?? '');

        return;
      }

      const messages = messagesIn(e.currentTarget);
      const at = messages.indexOf(message);
      const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: messages.length - 1 }[e.key];

      if (to !== undefined) {
        e.preventDefault();
        messages[to]?.focus({ preventScroll: true });
        messages[to]?.scrollIntoView({ block: 'nearest' });
      }
    },
  };
};

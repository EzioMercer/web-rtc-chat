import { chatOf } from '../../../core/chat/chatOf.ts';
import { useEffect, useEffectEvent, useLayoutEffect, type RefObject } from 'react';
import type { Message } from '../../../core/chat/types.ts';
import { countsAsUnread } from '../../../store/chat/countsAsUnread.ts';
import { seeMessages } from '../../../store/thunks/seen/seeMessages.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { SEEN_LOOK_MS, SEEN_SHARE } from '../config.ts';

// Whether a bubble is on screen in the list: enough of it (see SEEN_SHARE).
const onScreen = (box: DOMRect, view: DOMRect) => (
  Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top) >= Math.min(box.height, view.height) * SEEN_SHARE
);

// Their messages in chat `key` count as seen once they have been on screen in the list (`messages`, the stretch it
// shows) while the page is in view, and so does every one before them (see messagesSeen): the newest one there from
// the first unread one on is looked for whenever the list changes (before it is drawn, so one that comes into view
// never shows as unread), and a moment after it scrolls or the page comes back into view. Nothing is looked for while
// nothing is unread.
export const useSeenOnScreen = (key: string, listRef: RefObject<HTMLDivElement | null>, messages: Message[]) => {
  const dispatch = useAppDispatch();
  const from = useAppSelector(state => chatOf(state.chat, key).unread.from);

  const look = useEffectEvent(() => {
    const list = listRef.current;
    const start = from === undefined ? -1 : messages.findIndex(message => message.id === from);

    if (!list || start < 0 || document.hidden) {
      return;
    }

    const view = list.getBoundingClientRect();
    const bubbles = new Map([...list.querySelectorAll<HTMLElement>('[data-id]')].map(bubble => [
      bubble.dataset.id,
      bubble,
    ]));
    let newest: string | undefined;

    for (const message of messages.slice(start)) {
      const box = countsAsUnread(message) ? bubbles.get(message.id)?.getBoundingClientRect() : undefined;

      if (box && box.top >= view.bottom) {
        break;
      }

      if (box && onScreen(box, view)) {
        newest = message.id;
      }
    }

    if (newest !== undefined) {
      dispatch(seeMessages(key, newest));
    }
  });

  useLayoutEffect(() => look(), [messages, from]);

  useEffect(() => {
    const list = listRef.current;
    let timer = 0;

    const later = () => {
      if (!timer) {
        timer = window.setTimeout(() => {
          timer = 0;
          look();
        }, SEEN_LOOK_MS);
      }
    };

    list?.addEventListener('scroll', later, { passive: true });
    document.addEventListener('visibilitychange', later);
    window.addEventListener('resize', later);

    return () => {
      list?.removeEventListener('scroll', later);
      document.removeEventListener('visibilitychange', later);
      window.removeEventListener('resize', later);
      window.clearTimeout(timer);
    };
  }, [listRef]);
};

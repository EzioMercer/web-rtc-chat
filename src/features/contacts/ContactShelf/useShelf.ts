import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Shelf } from '../../../core/chat/Shelf.ts';
import type { Message } from '../../../core/chat/types.ts';
import { shelfMessages } from '../../../store/chat/shelfMessages.ts';
import { loadShelf, type ShelfEdge } from '../../../store/thunks/pages/loadShelf.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { scrollParent } from '../../../utils/scrollParent.ts';
import { SHELF_AHEAD } from './config.ts';

// The messages on list `shelf` of chat `key`, the newest first, from the whole saved chat: a page is read at once, the
// next ones as `endRef`'s element, put after the list, comes near the screen. `more`: there are older ones to read.
// What comes, changes or is deleted meanwhile shows at once.
export const useShelf = (key: string, shelf: Shelf) => {
  const dispatch = useAppDispatch();
  const loaded = useAppSelector(state => shelfMessages(state.chat, key, shelf));
  // How far back it is read; undefined: nothing is yet, null: all of it is.
  const [edge, setEdge] = useState<ShelfEdge | null | undefined>(undefined);
  const [failure, setFailure] = useState<Error | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  // Drawn instead of the list, with a way to try again (see PartBoundary).
  if (failure) {
    throw failure;
  }

  const read = useEffectEvent(() => {
    if (busy.current || edge === null) {
      return;
    }

    busy.current = true;
    dispatch(loadShelf(key, shelf, edge ?? null))
      .then(setEdge, (err: unknown) => setFailure(err instanceof Error ? err : new Error(String(err))))
      .finally(() => {
        busy.current = false;
      });
  });

  // Watched anew after each page: the end may still be near the screen, and only a change is told.
  useEffect(() => {
    const end = endRef.current;

    if (!end || edge === null) {
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting) {
        read();
      }
    }, { root: scrollParent(end), rootMargin: `${SHELF_AHEAD}px 0px` });

    observer.observe(end);

    return () => observer.disconnect();
  }, [edge]);

  const messages: Message[] = edge === undefined
    ? []
    // Older ones loaded by chance may have others missing between them: they show once the list is read that far.
    : loaded.filter(message => edge === null || message.at >= edge.at).reverse();

  return { messages, more: edge !== null, endRef };
};

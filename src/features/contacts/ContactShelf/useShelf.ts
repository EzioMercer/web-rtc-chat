import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Shelf } from '../../../core/chat/Shelf.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { shelfFrom } from '../../../store/chat/shelfFrom.ts';
import { shelfMessages } from '../../../store/chat/shelfMessages.ts';
import { shelfUpTo } from '../../../store/chat/shelfUpTo.ts';
import type { AppThunk } from '../../../store/store.ts';
import { loadShelfNewer } from '../../../store/thunks/pages/loadShelfNewer.ts';
import { loadShelfOlder } from '../../../store/thunks/pages/loadShelfOlder.ts';
import { loadShelfUntil } from '../../../store/thunks/pages/loadShelfUntil.ts';
import { shelfEdge } from '../../../store/thunks/pages/shelfEdge.ts';
import type { ShelfEdge, ShelfNewerEdge, ShelfPart } from '../../../store/thunks/pages/types.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Period } from '../../../utils/Period.ts';
import { periodAfter } from '../../../utils/periodAfter.ts';
import { scrollParent } from '../../../utils/scrollParent.ts';
import { SHELF_AHEAD } from './config.ts';
import { nearItems } from './nearItems.ts';
import { shelfMonths } from './shelfMonths.ts';
import { skippedBefore } from './skippedBefore.ts';
import { useShelfScroll } from './useShelfScroll.ts';

// The messages on list `shelf` of chat `key`, month by month, the newest first, from the whole saved chat, but only the
// part of it around what is on screen: a page is read at once, the next ones as an end of the part (`newerRef`,
// `olderRef`: elements put before and after the list, drawn while there is more that way) comes near the screen, and
// what is far from it at the other end is let go of. `goTo` goes to a month without reading what is between. What
// comes, changes or is deleted meanwhile shows at once.
export const useShelf = (key: string, shelf: Shelf) => {
  const dispatch = useAppDispatch();
  const format = useFormat();
  const loaded = useAppSelector(state => shelfMessages(state.chat, key, shelf));
  // What is drawn; null: nothing is read yet.
  const [part, setPart] = useState<ShelfPart | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const newerRef = useRef<HTMLDivElement>(null);
  const olderRef = useRef<HTMLDivElement>(null);
  // The read under way; one that another took the place of (gone to a month) changes nothing any more.
  const reading = useRef<object | null>(null);

  // Drawn instead of the list, with a way to try again (see PartBoundary).
  if (failure) {
    throw failure;
  }

  // Others loaded by chance may have some missing before them: they show once the list is read that far.
  const from = part?.older ? shelfFrom(loaded, part.older) : 0;
  const upTo = part?.newer ? shelfUpTo(loaded, part.newer) : loaded.length;
  const messages = part ? loaded.slice(from, upTo).reverse() : [];
  const months = shelfMonths(messages, format.startOfMonth);
  const drawPart = useShelfScroll(listRef, part?.newer === null, months);

  // Null when another read took this one's place meanwhile.
  const read = <T>(thunk: AppThunk<Promise<T>>): Promise<{ found: T } | null> => {
    const turn = {};

    const isMine = () => {
      const mine = reading.current === turn;

      if (mine) {
        reading.current = null;
      }

      return mine;
    };

    reading.current = turn;

    return dispatch(thunk).then(
      found => (isMine() ? { found } : null),
      (err: unknown) => (isMine() ? Promise.reject(err as Error) : null),
    );
  };

  // Where the list is to be cut at an end, far from the screen; null: nowhere, or not at a message it could be read
  // from again.
  const cutAt = (end: 'first' | 'last'): { index: number; edge: ShelfEdge } | null => {
    const list = listRef.current;
    const box = list && scrollParent(list);
    const id = box ? nearItems(list, box)[end] : undefined;
    const index = messages.findIndex(message => message.id === id);

    if (index < 0 || index === (end === 'first' ? 0 : messages.length - 1)) {
      return null;
    }

    const edge = dispatch(shelfEdge(key, messages[index]));

    return edge && { index, edge };
  };

  const onOlder = useEffectEvent((older: ShelfEdge | null) => {
    const cut = cutAt('first');
    const newer = part?.newer ?? null;

    drawPart(() => setPart({
      older,
      newer: cut ? { ...cut.edge, skipped: skippedBefore(months, cut.index, newer?.skipped ?? 0) } : newer,
    }));
  });

  const onNewer = useEffectEvent((newer: ShelfNewerEdge | null) => {
    const older = cutAt('last')?.edge ?? part?.older ?? null;

    drawPart(() => setPart({ older, newer }));
  });

  const onNear = useEffectEvent((end: Element) => {
    if (reading.current) {
      return;
    }

    const failed = (err: unknown) => setFailure(err instanceof Error ? err : new Error(String(err)));

    if (end === newerRef.current && part?.newer) {
      read(loadShelfNewer(key, shelf, part.newer)).then(done => done && onNewer(done.found), failed);
    } else if (end === olderRef.current && (!part || part.older)) {
      read(loadShelfOlder(key, shelf, part?.older ?? null)).then(done => done && onOlder(done.found), failed);
    }
  });

  // Watched anew after each page: an end may still be near the screen, and only a change is told.
  useEffect(() => {
    const ends = [newerRef.current, olderRef.current].filter(end => end !== null);

    if (!ends.length) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      // The last thing told of each end.
      entries => new Map(entries.map(entry => [entry.target, entry.isIntersecting]))
        .forEach((near, end) => near && onNear(end)),
      { root: scrollParent(ends[0]), rootMargin: `${SHELF_AHEAD}px 0px` },
    );

    ends.forEach(end => observer.observe(end));

    return () => observer.disconnect();
  }, [part]);

  return {
    months,
    // How many of the first month's messages are before those drawn.
    skipped: part?.newer?.skipped ?? 0,
    // Whether there is more to read each way.
    newer: Boolean(part?.newer),
    older: !part || part.older !== null,
    listRef,
    newerRef,
    olderRef,
    // Goes to the month that starts at `month`, its name at the top with the focus, and tells `onThere` right before
    // it is drawn. Nothing happens if there is nothing on the list any more up to then.
    goTo: (month: number, onThere: () => void) => {
      // The page this took the place of is asked for again.
      const goOn = () => setPart(current => current && { ...current });

      return read(loadShelfUntil(key, shelf, periodAfter(month, Period.Month))).then((done) => {
        if (done?.found) {
          drawPart(() => {
            onThere();
            setPart(done.found);
          }, true);
        } else {
          goOn();
        }
      }, (err: unknown) => {
        goOn();

        throw err;
      });
    },
  };
};

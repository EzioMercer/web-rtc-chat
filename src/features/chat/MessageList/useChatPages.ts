import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { type Message, MessageKind, type ReplyPart } from '../../../core/chat/types.ts';
import { stretchOf } from '../../../core/chat/stretchOf.ts';
import { loadAround } from '../../../store/thunks/pages/loadAround.ts';
import { loadMessages } from '../../../store/thunks/pages/loadMessages.ts';
import { loadNewer } from '../../../store/thunks/pages/loadNewer.ts';
import { loadOlder } from '../../../store/thunks/pages/loadOlder.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import type { AppThunk } from '../../../store/store.ts';
import { PRELOAD_SCREENS } from '../config.ts';

const NONE: Message[] = [];

// A message gone to stands out this long (ms).
const FLASH_MS = 1500;
const NO_GAPS: string[] = [];

// What the list knew after it was last drawn or scrolled.
type Shape = { first?: string; last?: string; newest: boolean; height: number; top: number };

// A message gone to, and the words of it to light up (a reply's part, see ReplyPart).
type Goal = { id: string; part?: ReplyPart };

// The part of chat `key` the list shows, and the reading of more of it as it is scrolled (see ChatState.gaps): one
// loaded stretch at a time, the newest unless another was gone to. A page is read once the list is PRELOAD_SCREENS
// from either end of the stretch, and one put before it leaves what is on screen where it was (by hand: Safari has no
// scroll anchoring, so the list turns it off everywhere). A new message at the end of the newest stretch scrolls to it,
// and the list kept at its end stays there.
export const useChatPages = (key: string, listRef: RefObject<HTMLDivElement | null>) => {
  const dispatch = useAppDispatch();
  const loaded = useAppSelector(state => state.chat.conversations[key] ?? NONE);
  const gaps = useAppSelector(state => state.chat.gaps[key] ?? NO_GAPS);
  // A message of the stretch shown; null: the newest.
  const [anchor, setAnchor] = useState<string | null>(null);
  // Counts the pages read, so the list checks again once one is in (it may still be short of the screen).
  const [reads, setReads] = useState(0);
  const busy = useRef(false);
  const shape = useRef<Shape>({ newest: true, height: 0, top: 0 });
  // Set to put the list's end in view once it is drawn.
  const toEnd = useRef(true);
  // A message gone to, to put in view once it is drawn (a new object each time, so going to it again works).
  const [target, setTarget] = useState<Goal | null>(null);
  // The message gone to, standing out for a moment (or the words of it).
  const [flash, setFlash] = useState<Goal | null>(null);
  const flashTimer = useRef(0);

  const { messages, older, newer } = useMemo(() => {
    const at = anchor === null ? -1 : loaded.findIndex(message => message.id === anchor);
    const [start, end] = stretchOf(loaded, gaps, at < 0 ? loaded.length - 1 : at);
    const shown = start === 0 && end === loaded.length ? loaded : loaded.slice(start, end);

    return { messages: shown, older: start < end && gaps.includes(loaded[start].id), newer: end < loaded.length };
  }, [loaded, gaps, anchor]);

  const remember = () => {
    const list = listRef.current;

    if (list) {
      shape.current = { ...shape.current, height: list.scrollHeight, top: list.scrollTop };
    }
  };

  const read = (thunk: AppThunk<Promise<void>>) => {
    busy.current = true;
    dispatch(thunk)
      .catch((err: unknown) => console.warn('The chat could not be read', err))
      .finally(() => {
        busy.current = false;
        setReads(count => count + 1);
      });
  };

  // Reads the next page when the list is near an end of the stretch that has more beyond it.
  const check = () => {
    const list = listRef.current;

    if (!list || busy.current || !messages.length) {
      return;
    }

    const margin = list.clientHeight * PRELOAD_SCREENS;

    if (older && list.scrollTop < margin) {
      read(loadOlder(key, messages[0].id));
    } else if (newer && list.scrollHeight - list.scrollTop - list.clientHeight < margin) {
      read(loadNewer(key, messages[messages.length - 1].id));
    }
  };

  useLayoutEffect(() => {
    const list = listRef.current;

    if (!list) {
      return;
    }

    const before = shape.current;
    const first = messages[0]?.id;
    const last = messages.at(-1)?.id;
    const newest = !newer;
    // At the end before this change: it stays there (a quote read a moment later makes the last bubble taller).
    const atEnd = before.height - before.top - list.clientHeight < 2;
    const kept = before.first !== undefined && first !== before.first
      && messages.some(message => message.id === before.first);

    const goal = target && list.querySelector(`[data-id="${CSS.escape(target.id)}"]`);

    if (goal) {
      goal.scrollIntoView({ block: 'center' });
      toEnd.current = false;
      setTarget(null);
      setFlash(target);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(null), FLASH_MS);
    } else if (toEnd.current || (newest && before.newest && (last !== before.last || atEnd))) {
      list.scrollTop = list.scrollHeight;
      toEnd.current = false;
    } else if (kept) {
      list.scrollTop = before.top + list.scrollHeight - before.height;
    }

    shape.current = { first, last, newest, height: list.scrollHeight, top: list.scrollTop };
  }, [messages, newer, listRef, target]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const byId = useMemo(() => new Map(loaded.map(message => [message.id, message])), [loaded]);
  // The messages answered by the replies shown, read (each on its own) when they aren't loaded, for their quotes:
  // each asked for once (one deleted is never found).
  const quoted = useRef(new Set<string>());

  useEffect(() => {
    const answered = messages.map(message => (message.kind === MessageKind.Deleted ? undefined : message.replyTo));
    const missing = [...new Set(answered)]
      .filter((id): id is string => id !== undefined && !byId.has(id) && !quoted.current.has(id));

    if (missing.length) {
      missing.forEach(id => quoted.current.add(id));
      dispatch(loadMessages(key, missing)).catch((err: unknown) => console.warn('The chat could not be read', err));
    }
  }, [dispatch, key, messages, byId]);

  // check reads this render's stretch: it runs again when the stretch changes or a page is in.
  useEffect(check, [messages, reads]);

  return {
    messages,
    // Every loaded message by id, for the quotes of replies (the one a reply answers may be loaded on its own).
    byId,
    older,
    newer,
    onScroll: () => {
      remember();
      check();
    },
    flash,
    // Goes to message `id`: read with the messages around it if it isn't loaded, then shown in the middle of the list,
    // standing out for a moment, or only `part` of its words if they are there (see MessageText). Nothing happens if it
    // isn't in the chat.
    goTo: (id: string, part?: ReplyPart) => {
      dispatch(loadAround(key, id))
        .then((found) => {
          if (found) {
            setAnchor(id);
            setTarget(part ? { id, part } : { id });
          }
        })
        .catch((err: unknown) => console.warn('The chat could not be read', err));
    },
    // Back to the newest messages, at the end of the chat.
    toNewest: () => {
      toEnd.current = true;
      setAnchor(null);

      const list = listRef.current;

      if (list && !newer) {
        list.scrollTop = list.scrollHeight;
      }
    },
  };
};

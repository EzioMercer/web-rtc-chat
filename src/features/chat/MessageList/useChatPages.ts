import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { MessageKind, type ReplyPart } from '../../../core/chat/types.ts';
import { stretchOf } from '../../../core/chat/stretchOf.ts';
import { loadAround } from '../../../store/thunks/pages/loadAround.ts';
import { loadMessages } from '../../../store/thunks/pages/loadMessages.ts';
import { loadNewer } from '../../../store/thunks/pages/loadNewer.ts';
import { loadOlder } from '../../../store/thunks/pages/loadOlder.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import type { AppThunk } from '../../../store/store.ts';
import { PRELOAD_SCREENS } from '../config.ts';
import { holdInView, type Held } from '../../../utils/holdInView.ts';
import { firstInView } from './firstInView.ts';
import { focusMessage } from './focusMessage.ts';
import type { Goal } from '../MessageRow/types.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

// A message gone to stands out this long (ms).
const FLASH_MS = 1500;

// What the list knew after it was last drawn, scrolled or grew: its first and last message, whether the newest is one
// of them, how high what is in it and what shows of it are, how far it is scrolled, and the first message in view.
type Shape = {
  first?: string;
  last?: string;
  newest: boolean;
  height: number;
  view: number;
  top: number;
  held: Held | null;
};

// Whether its end was in view.
const atEnd = ({ height, top, view }: Shape) => height - top - view < 2;

const rowOf = (list: HTMLElement, id: string) => list.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);

// The part of chat `key` the list shows, and the reading of more of it as it is scrolled (see Chat.gaps): one
// loaded stretch at a time, the newest unless another was gone to. A page is read once the list is PRELOAD_SCREENS
// from either end of the stretch, and one put before it leaves what is on screen where it was (by hand: Safari has no
// scroll anchoring, so the list turns it off everywhere). A new message at the end of the newest stretch scrolls to it,
// and a list at the end of it stays there whatever grows in it (a picture whose size wasn't known, see Frame) or takes
// its room (the message field on more lines, a phone's keyboard). Anywhere else what is on screen stays where it is.
export const useChatPages = (key: string, listRef: RefObject<HTMLDivElement | null>) => {
  const dispatch = useAppDispatch();
  const loaded = useAppSelector(state => chatOf(state.chat, key).messages);
  const gaps = useAppSelector(state => chatOf(state.chat, key).gaps);
  // A message to show, asked for from outside (it is loaded: see showInChat and showFound).
  const wanted = useAppSelector(state => (state.ui.goal?.key === key ? state.ui.goal : null));
  // A message of the stretch shown; null: the newest.
  const [anchor, setAnchor] = useState<string | null>(wanted?.id ?? null);
  // Counts the pages read, so the list checks again once one is in (it may still be short of the screen).
  const [reads, setReads] = useState(0);
  const busy = useRef(false);
  const shape = useRef<Shape>({ newest: true, height: 0, view: 0, top: 0, held: null });
  // Set to put the list's end in view once it is drawn.
  const toEnd = useRef(true);
  // A message gone to, to put in view once it is drawn (a new object each time, so going to it again works).
  const [target, setTarget] = useState<Goal | null>(wanted);
  // The message gone to, standing out for a moment (or the words of it).
  const [flash, setFlash] = useState<Goal | null>(null);
  const flashTimer = useRef(0);
  const [known, setKnown] = useState(wanted);

  if (wanted !== known) {
    setKnown(wanted);

    if (wanted) {
      setAnchor(wanted.id);
      setTarget(wanted);
    } else if (flash?.stays) {
      setFlash(null);
    }
  }

  const at = anchor === null ? -1 : loaded.findIndex(message => message.id === anchor);
  const [start, end] = stretchOf(loaded, gaps, at < 0 ? loaded.length - 1 : at);
  const messages = start === 0 && end === loaded.length ? loaded : loaded.slice(start, end);
  const older = start < end && gaps.includes(loaded[start].id);
  const newer = end < loaded.length;

  // Scrolled, or something in the list or the list itself changed its size: one that was at its end is put back there,
  // unless it was scrolled up; in any other, what grew above the first message in view doesn't push it down.
  const settle = () => {
    const list = listRef.current;
    const before = shape.current;

    if (!list) {
      return;
    }

    const resized = list.scrollHeight !== before.height || list.clientHeight !== before.view;

    if (resized && before.newest && atEnd(before) && list.scrollTop >= before.top - 1) {
      list.scrollTop = list.scrollHeight;
    } else if (resized) {
      holdInView(list, before);
    }

    shape.current = {
      ...before,
      height: list.scrollHeight,
      view: list.clientHeight,
      top: list.scrollTop,
      held: firstInView(list),
    };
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
    const kept = before.first !== undefined && first !== before.first
      && messages.some(message => message.id === before.first);

    const goal = target && rowOf(list, target.id);

    if (goal) {
      goal.scrollIntoView({ block: 'center' });
      toEnd.current = false;
      setTarget(null);
      setFlash(target);
      window.clearTimeout(flashTimer.current);

      if (!target.stays) {
        flashTimer.current = window.setTimeout(() => setFlash(null), FLASH_MS);
      }
    } else if (toEnd.current || (newest && before.newest && (last !== before.last || atEnd(before)))) {
      list.scrollTop = list.scrollHeight;
      toEnd.current = false;
    } else if (!holdInView(list, before) && kept) {
      list.scrollTop = before.top + list.scrollHeight - before.height;
    }

    shape.current = {
      first,
      last,
      newest,
      height: list.scrollHeight,
      view: list.clientHeight,
      top: list.scrollTop,
      held: firstInView(list),
    };
  }, [messages, newer, listRef, target]);

  const onResize = useEffectEvent(settle);

  // Told before what grew is drawn, so it never shows out of place.
  useEffect(() => {
    const list = listRef.current;

    if (!list) {
      return undefined;
    }

    const observer = new ResizeObserver(() => onResize());

    observer.observe(list);
    list.querySelectorAll(':scope > section').forEach(section => observer.observe(section));

    return () => observer.disconnect();
  }, [messages, listRef]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  // Once all is drawn: the text field takes the focus when a chat opens.
  useEffect(() => {
    const goal = flash?.focus && listRef.current && rowOf(listRef.current, flash.id);

    if (goal) {
      focusMessage(goal);
    }
  }, [flash, listRef]);

  const byId = new Map(loaded.map(message => [message.id, message]));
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

  // Goes to message `id`: read with the messages around it if it isn't loaded, then shown in the middle of the list,
  // standing out for a moment, or only `part` of its words if they are there (see MessageText). Nothing happens if it
  // isn't in the chat.
  const goTo = (id: string, part?: ReplyPart) => {
    dispatch(loadAround(key, id))
      .then((found) => {
        if (found) {
          setAnchor(id);
          setTarget({ id, part });
        }
      })
      .catch((err: unknown) => console.warn('The chat could not be read', err));
  };

  return {
    messages,
    // Every loaded message by id, for the quotes of replies (the one a reply answers may be loaded on its own).
    byId,
    older,
    newer,
    onScroll: () => {
      settle();
      check();
    },
    flash,
    goTo,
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

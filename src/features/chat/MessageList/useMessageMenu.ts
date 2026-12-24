import { useEffect, useRef, useState } from 'react';
import { MessageKind, type Message, type Pins } from '../../../core/chat/types.ts';
import { canReact } from '../../../core/chat/canReact.ts';
import { isAwaited } from '../../../store/backup/isAwaited.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { findMessage } from '../../../store/thunks/chat/findMessage.ts';
import { reactToMessage } from '../../../store/thunks/reaction/reactToMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { DOUBLE_TAP_REACTION } from '../config.ts';
import type { MessageAction } from '../MessageMenu/MessageAction.ts';
import { doubleTaps } from './doubleTaps.ts';
import { messageActions } from './messageActions.ts';
import type { Point } from '../MessageRow/types.ts';

// The open menu: its message, what it offered when it opened (it doesn't change under the finger), and where that was
// pressed.
type OpenMenu = { id: string; actions: MessageAction[]; at?: Point };

// The menu of one message in chat `key`, and the taps that open it or, made twice, react instead (see
// DOUBLE_TAP_REACTION).
export const useMessageMenu = (key: string, reach: ChatReach, pins: Pins | undefined) => {
  const dispatch = useAppDispatch();
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  // The message whose menu is open, for the taps: known at once, before anything is drawn.
  const openFor = useRef<string | null>(null);
  // A tap whose menu waits for a second one: a second tap meanwhile is a double tap (see tapMenu).
  const firstTap = useRef<{ id: string; timer: number } | null>(null);
  // The last two taps that open or close a menu, to measure a double tap by (see doubleTaps).
  const lastTaps = useRef<{ id: string; at: number }[]>([]);

  const show = (next: OpenMenu | null) => {
    openFor.current = next?.id ?? null;
    setMenu(next);
  };

  const closeMenu = () => show(null);

  // What it offers is read from the store as it opens: a timer may open it.
  const openMenu = (id: string, at?: Point) => {
    const message = dispatch(findMessage(key, id));
    const awaited = dispatch((_, getState) => isAwaited(getState().backup, key, id));

    show(message ? { id, at, actions: messageActions(message, reach, pins, awaited) } : null);
  };

  const toggleMenu = (id: string, at?: Point) => {
    if (openFor.current === id) {
      closeMenu();
    } else {
      openMenu(id, at);
    }
  };

  const react = (id: string, emoji: string) => dispatch(reactToMessage(key, id, emoji));

  // Whether we can react to a message: not in a blocked contact's chat or in Notes.
  const reactable = (message: Message | undefined): message is Message => (
    message !== undefined && reach === ChatReach.Everyone && canReact(message)
  );

  // A double tap or double-click: the double tap's reaction, or taken away when it is ours already.
  const doubleTap = (id: string) => {
    const message = dispatch(findMessage(key, id));

    if (reactable(message)) {
      closeMenu();
      react(id, message.kind !== MessageKind.Deleted && message.reactions?.mine === DOUBLE_TAP_REACTION
        ? ''
        : DOUBLE_TAP_REACTION);
    }
  };

  const endFirstTap = () => {
    if (firstTap.current) {
      window.clearTimeout(firstTap.current.timer);
    }

    firstTap.current = null;
  };

  // How long the last double tap on message `id` took: from the tap before the last one to the last one.
  const noteDoubleTap = (id: string) => {
    const [first, second] = lastTaps.current;

    if (first?.id === id && second?.id === id) {
      doubleTaps.note(second.at - first.at);
    }

    lastTaps.current = [];
  };

  useEffect(() => () => window.clearTimeout(firstTap.current?.timer), []);

  return {
    menu,
    reactable,
    react,
    openMenu,
    toggleMenu,
    closeMenu,
    // A tap that opens a message's menu, or closes it. Where the message can get our reaction, the menu waits a moment
    // (see doubleTaps): a second tap meanwhile reacts instead, and this says so.
    tapMenu: (id: string, at: Point, when: number) => {
      const waited = firstTap.current?.id === id;

      lastTaps.current = [...lastTaps.current, { id, at: when }].slice(-2);
      endFirstTap();

      if (waited) {
        noteDoubleTap(id);
        doubleTap(id);

        return true;
      }

      if (openFor.current === id || !reactable(dispatch(findMessage(key, id)))) {
        toggleMenu(id, at);
      } else {
        const timer = window.setTimeout(() => {
          firstTap.current = null;
          openMenu(id, at);
        }, doubleTaps.wait());

        firstTap.current = { id, timer };
      }

      return false;
    },
    // The browser's double-click, right after its second click: by the system's own setting, so it also comes for a
    // second tap slower than the menu waited (the menu opened, and that tap closed it). That one is measured, so the
    // wait grows. On a computer a text's single click does nothing, so this is the only way there.
    doubleClick: (id: string) => {
      noteDoubleTap(id);
      endFirstTap();
      doubleTap(id);
    },
  };
};

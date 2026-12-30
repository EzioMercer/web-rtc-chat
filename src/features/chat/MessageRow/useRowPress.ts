import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { MessageKind } from '../../../core/chat/types.ts';
import { isFileCard } from './isFileCard.ts';
import { isOnCaption } from './isOnCaption.ts';
import { isOnControl } from './isOnControl.ts';
import type { Point, RowActs, ShownMessage } from './types.ts';
import { useHold } from './useHold.ts';
import { useSwipeReply } from './useSwipeReply.ts';

// A touch held longer than this is the phone's text selection, not a tap.
const TAP_MS = 400;

type Options = {
  message: ShownMessage;
  // Whether it can be answered, whether it can get our reaction, and whether messages are being selected.
  answerable: boolean;
  reactable: boolean;
  picking: boolean;
  acts: RowActs;
};

const pointOf = (e: MouseEvent | PointerEvent): Point => ({ x: e.clientX, y: e.clientY });

const textSelected = () => !(window.getSelection()?.isCollapsed ?? true);

// What presses on a message do: `row` goes on its whole line, `bubble` on the message itself, in it.
// Chat text opens its menu with a tap; voice and video messages and locations, whose tap plays or opens them, with a
// long press; a file (see isFileCard) with either. What is said in a voice message, under it, is chat text too. With a
// mouse the right button opens it. A swipe answers (see useSwipeReply), a double tap reacts, and a press beside the
// bubble starts selecting messages.
export const useRowPress = ({ message, answerable, reactable, picking, acts }: Options) => {
  const { id } = message;
  const words = message.kind === MessageKind.Text;
  const card = isFileCard(message);
  const press = useRef({ at: 0, touch: false });
  // The last press made a double tap: the browser's own double-click for it, which can come late on a busy phone, isn't
  // taken again.
  const doubled = useRef(false);
  const hold = useHold();
  const { ref, swipe, ...swiping } = useSwipeReply(() => acts.reply(id));

  const tapMenu = (e: MouseEvent) => {
    e.stopPropagation();
    doubled.current = acts.tapMenu(id, pointOf(e), e.timeStamp);
  };

  const longPress = (e: MouseEvent) => press.current.touch && e.timeStamp - press.current.at > TAP_MS;

  // On a phone, a tap opens the message menu; a long press (selecting text) is left to the phone and its menu. A
  // mouse's click does nothing.
  const wordsClick = (e: MouseEvent) => {
    if (press.current.touch && !textSelected() && !longPress(e)) {
      tapMenu(e);
    }
  };

  // A file's bubble beside the file; a tap that opened the file (see FileBubble) only closes the menu. A long press on
  // its caption is the phone's text selection, as on a text.
  const cardClick = (e: MouseEvent) => {
    if (e.defaultPrevented) {
      acts.closeMenu();
    } else if (!textSelected() && !(isOnCaption(e) && longPress(e))) {
      tapMenu(e);
    }
  };

  // With a mouse or touchpad, the right button (or two-finger tap) opens the menu instead of the browser's. On words,
  // unless some are selected: then the browser's menu can copy them, and on a phone, where a long press also sends
  // this event, that one is left to the phone. On anything else the phone's own menu for a picture or link stays shut
  // (its long press opens ours, see useHold).
  const contextMenu = (e: MouseEvent) => {
    if (picking) {
      return;
    }

    const { touch } = press.current;

    if ((words || isOnCaption(e)) && (touch || textSelected())) {
      return;
    }

    e.preventDefault();

    if (!touch) {
      acts.openMenu(id, pointOf(e));
    }
  };

  // Under a voice or round video message: what is said in it is a text, the sound itself isn't.
  const saidClick = (e: MouseEvent) => {
    if (isOnCaption(e)) {
      wordsClick(e);
    }
  };

  // Where a double tap reacts: on a text or a file, but not on something of its own in it.
  const isTapped = (e: MouseEvent) => !isOnControl(e) && (words || card || isOnCaption(e));

  // A double-click selects a word, which would offer Reply to selected words: on what reacts to it, it doesn't.
  // Dragging over words still selects them.
  const keepWords = (e: MouseEvent) => {
    if (e.detail >= 2 && reactable && isTapped(e)) {
      e.preventDefault();
    }
  };

  const doubleClick = (e: MouseEvent) => {
    if (!picking && !doubled.current && isTapped(e)) {
      acts.doubleClick(id);
    }
  };

  return {
    ref,
    swipe,
    row: {
      // Every press on the line, also on what keeps it to itself (a reaction, a player).
      onPointerDownCapture: (e: PointerEvent) => {
        press.current = { at: e.timeStamp, touch: e.pointerType !== 'mouse' };
        doubled.current = false;
        hold.reset();
        swiping.reset();
      },
      // Held with a finger, the bubble opens its menu (its words are the phone's to select), and the line beside it
      // starts selecting messages with this one.
      onPointerDown: (e: PointerEvent) => {
        swiping.down(e, answerable);

        if (picking) {
          return;
        }

        if (e.target === e.currentTarget) {
          hold.start(e, () => acts.pick(id));
        } else if (!words && !isOnCaption(e)) {
          const at = pointOf(e);

          hold.start(e, () => acts.openMenu(id, at));
        }
      },
      onPointerMove: (e: PointerEvent) => {
        if (swiping.move(e)) {
          hold.end();
        } else {
          hold.move(e);
        }
      },
      onPointerUp: () => {
        hold.end();
        swiping.up();
      },
      onPointerCancel: () => {
        hold.end();
        swiping.cancel();
      },
      // Seen before the bubble's own handlers: the click after a swipe or long press only ends it; while selecting, any
      // click on the line ticks or unticks its message and goes no further (a file doesn't open, a voice message
      // doesn't play); a mouse's click beside the bubble starts selecting, unless it ends dragging over words to select
      // them.
      onClickCapture: (e: MouseEvent) => {
        if (swiping.justSwiped() || hold.wasHeld()) {
          e.preventDefault();
          e.stopPropagation();
        } else if (picking) {
          e.preventDefault();
          e.stopPropagation();
          acts.pick(id);
        } else if (e.target === e.currentTarget && !press.current.touch && !textSelected()) {
          e.stopPropagation();
          acts.pick(id);
        }
      },
      onContextMenu: (e: MouseEvent) => {
        if (picking) {
          e.preventDefault();
        }
      },
    },
    bubble: {
      onMouseDown: keepWords,
      onDoubleClick: doubleClick,
      onClick: words ? wordsClick : card ? cardClick : saidClick,
      onContextMenu: contextMenu,
    },
  };
};

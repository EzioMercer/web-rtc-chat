import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { canReply } from '../../../store/chat/canReply.ts';
import { findMessage } from '../../../store/thunks/chat/findMessage.ts';
import type { Replying } from '../../../store/ui/types.ts';
import { replyStarted } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { useT } from '../../../hooks/useT.ts';
import { SELECTION_GAP, SELECTION_PRESS_MS } from '../config.ts';
import { selectedWords } from './selectedWords.ts';
import { trimPart } from './trimPart.ts';
import styles from './SelectionReply.module.css';

type Props = {
  convKey: string;
  // The conversation's list of messages: only a selection in it counts.
  listRef: RefObject<HTMLDivElement | null>;
};

const same = (a: Replying | null, b: Replying | null) => a?.id === b?.id && a?.part?.at === b?.part?.at
  && a?.part?.text === b?.part?.text;

// Above the message field while words of one message that can be answered are selected: a reply to those words (or to
// the whole message, when all of it is selected). The same on phones and computers, and the phone's or browser's own
// menu for the selection stays as it is: a web page can't add to it, and ours never covers it.
export const SelectionReply = ({ convKey, listRef }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const [chosen, setChosen] = useState<Replying | null>(null);
  // What the button stood for when it was pressed.
  const [pressed, setPressed] = useState<Replying | null>(null);
  const pressTimer = useRef(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // A finger or the mouse is down: the words may not be chosen yet.
  const down = useRef(false);
  const shown = chosen ?? pressed;
  const showing = shown !== null;

  useEffect(() => {
    const update = () => {
      const list = listRef.current;
      const words = list ? selectedWords(list, document.getSelection()) : null;
      const message = words ? dispatch(findMessage(convKey, words.id)) : undefined;
      const text = message && canReply(message) ? textOf(message) : undefined;
      const part = words && text !== undefined ? trimPart(text, words.start, words.end) : null;
      const next = words && part ? { id: words.id, ...(fitsPart(text, part) ? { part } : {}) } : null;

      setChosen(current => (same(current, next) ? current : next));
    };

    update();
    document.addEventListener('selectionchange', update);

    return () => document.removeEventListener('selectionchange', update);
  }, [convKey, dispatch, listRef]);

  useEffect(() => {
    const press = () => {
      down.current = true;
    };

    const release = () => {
      down.current = false;
    };

    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);

    return () => {
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', release, true);
      document.removeEventListener('pointercancel', release, true);
      window.clearTimeout(pressTimer.current);
    };
  }, []);

  // The button never hides the words chosen, as it would the newest message's last line: once they are chosen (the
  // finger or mouse up), words under it move up above it, the list making room at its end while the button shows.
  // Checked once each time it shows: a phone's own handles, dragged on, would chase the list.
  useLayoutEffect(() => {
    const list = listRef.current;

    if (!showing || !list) {
      return undefined;
    }

    let checked = false;

    const reveal = () => {
      const button = buttonRef.current;
      const selection = document.getSelection();

      if (checked || down.current || !button || !selection?.rangeCount) {
        return;
      }

      checked = true;

      const box = button.getBoundingClientRect();
      // The selection's lines, each its own box: on a wide screen words beside the button aren't under it.
      const lines = [...selection.getRangeAt(0).getClientRects()];
      const under = lines.filter(line => line.bottom + SELECTION_GAP > box.top
        && line.right > box.left - SELECTION_GAP && line.left < box.right + SELECTION_GAP);

      if (!under.length) {
        return;
      }

      const over = Math.max(...under.map(line => line.bottom)) + SELECTION_GAP - box.top;
      const above = Math.min(...lines.map(line => line.top)) - list.getBoundingClientRect().top;
      // Not so far that their start, if it is in view, leaves the list.
      const by = above > 0 ? Math.min(over, above) : over;

      if (by > 0) {
        list.style.paddingBottom = `${parseFloat(getComputedStyle(list).paddingBottom) + by}px`;
        list.scrollTop += by;
      }
    };

    reveal();
    // After the listener above that notes the finger or mouse is up.
    document.addEventListener('pointerup', reveal, true);
    document.addEventListener('pointercancel', reveal, true);

    return () => {
      document.removeEventListener('pointerup', reveal, true);
      document.removeEventListener('pointercancel', reveal, true);
      list.style.paddingBottom = '';
    };
  }, [showing, listRef]);

  if (!shown) {
    return null;
  }

  return (
    <div className={styles.dock}>
      <button
        ref={buttonRef}
        className={styles.button}
        type="button"
        onPointerDown={() => {
          window.clearTimeout(pressTimer.current);
          setPressed(shown);
          pressTimer.current = window.setTimeout(() => setPressed(null), SELECTION_PRESS_MS);
        }}
        // With a mouse, the selection and the focus stay where they are until the click. On mousedown, not
        // pointerdown: in Safari that would cancel the tap itself.
        onMouseDown={e => e.preventDefault()}
        onClick={() => {
          window.clearTimeout(pressTimer.current);
          setPressed(null);
          dispatch(replyStarted({ key: convKey, ...shown }));
          // Done with: the phone's menu for it closes, and the message field takes the focus (see Composer).
          document.getSelection()?.removeAllRanges();
        }}
      >
        <Icon name="reply" size={18} />
        <span>{t('chat.replyToSelection')}</span>
      </button>
    </div>
  );
};

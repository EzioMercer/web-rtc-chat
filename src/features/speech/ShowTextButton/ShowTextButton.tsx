import { useLayoutEffect, useRef } from 'react';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { showText } from '../../../store/thunks/speech/showText.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { focusMessage } from '../../chat/MessageList/focusMessage.ts';
import styles from './ShowTextButton.module.css';

type Props = {
  note: NoteRef;
  // It is being written out: the button stays, so the focus does, and does nothing.
  working: boolean;
};

// Beside a voice or round video message without a text: writes out what is said in it.
export const ShowTextButton = ({ note, working }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const ref = useRef<HTMLButtonElement>(null);

  // Once the text is there the button goes, and the keyboard's focus on it goes to the message, which is then read with
  // it. After a tap nobody looks for the focus, and its ring around the message would only puzzle.
  useLayoutEffect(() => {
    const button = ref.current;

    return () => {
      const message = button?.matches(':focus-visible') ? button.closest<HTMLElement>('[data-id]') : null;

      if (message) {
        focusMessage(message);
      }
    };
  }, []);

  return (
    <button
      ref={ref}
      className={styles.button}
      type="button"
      title={t('speech.show')}
      aria-label={t('speech.show')}
      aria-disabled={working}
      onClick={(e) => {
        e.stopPropagation();

        if (!working) {
          void dispatch(showText(note));
        }
      }}
    >
      <Icon name="text" size={18} />
    </button>
  );
};

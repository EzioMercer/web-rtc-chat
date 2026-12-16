import { type ClipboardEvent, type KeyboardEvent, type RefObject, useLayoutEffect, useRef } from 'react';
import { MAX_TEXT_CHARS } from '../../../core/chat/config.ts';
import { useHasKeyboard } from '../../../hooks/useHasKeyboard.ts';
import styles from './MessageBox.module.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  // Its name for screen readers, where the placeholder isn't one.
  label?: string;
  disabled?: boolean;
  onPaste?: (e: ClipboardEvent) => void;
  // Runs first; a key it marks as handled (preventDefault) does nothing more.
  onKeyDown?: (e: KeyboardEvent) => void;
  ref?: RefObject<HTMLTextAreaElement | null>;
};

// The box a message's text is written in: a chat text, or a file's caption. It grows with the text, up to about six
// lines (then it scrolls). With a real keyboard Enter sends and Shift+Enter starts a new line; on a phone's keyboard
// Enter is a new line and the window's own button sends, like other messengers. Not while a word is being composed
// (Chinese, Japanese…). A textarea, not an input: it takes several lines, and Chrome on Android doesn't put its
// password, card and address bar over the keyboard for it.
export const MessageBox = (
  { value, onChange, onSend, placeholder, label, disabled, onPaste, onKeyDown, ref }: Props,
) => {
  const own = useRef<HTMLTextAreaElement>(null);
  const box = ref ?? own;
  const keyboard = useHasKeyboard();

  useLayoutEffect(() => {
    const element = box.current;

    if (element) {
      element.style.height = 'auto';
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    }
  }, [box, value]);

  const keyDown = (e: KeyboardEvent) => {
    onKeyDown?.(e);

    if (!e.defaultPrevented && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && keyboard) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <textarea
      ref={box}
      className={styles.box}
      rows={1}
      maxLength={MAX_TEXT_CHARS}
      value={value}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
      dir="auto"
      enterKeyHint={keyboard ? 'send' : 'enter'}
      autoFocus={keyboard}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
      onPaste={onPaste}
      onKeyDown={keyDown}
    />
  );
};

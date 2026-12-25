import { hasKeyboard } from '../../../utils/hasKeyboard.ts';

// Puts the focus on a message, where a screen reader goes on from. With a keyboard every message can have it (see
// useMessageKeys); on a phone only while it does, or a tap on the message would take it from the text field later.
export const focusMessage = (message: HTMLElement) => {
  if (!message.hasAttribute('tabindex')) {
    message.tabIndex = -1;

    if (!hasKeyboard()) {
      message.addEventListener('blur', () => message.removeAttribute('tabindex'), { once: true });
    }
  }

  message.focus({ preventScroll: true });
};

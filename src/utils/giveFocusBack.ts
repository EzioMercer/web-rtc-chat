import { hasKeyboard } from './hasKeyboard.ts';

const FIELD = 'input, textarea, [contenteditable="true"]';

// Focus goes back to what had it before a menu or a window opened. On a phone not to a text field: that would pop up
// the on-screen keyboard nobody asked for.
export const giveFocusBack = (to: Element | null) => {
  if (to instanceof HTMLElement && to.isConnected && to !== document.body && (hasKeyboard() || !to.matches(FIELD))) {
    to.focus({ preventScroll: true });
  }
};

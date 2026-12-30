import { hasKeyboard } from './hasKeyboard.ts';

const FIELD = 'input, textarea, [contenteditable="true"]';

// Also one of another window (a player's tab), which has an HTMLElement of its own.
const isHtml = (element: Element | null): element is HTMLElement => element !== null && 'focus' in element;

// Focus goes back to what had it before a menu or a window opened. On a phone not to a text field: that would pop up
// the on-screen keyboard nobody asked for.
export const giveFocusBack = (to: Element | null) => {
  if (isHtml(to) && to.isConnected && to !== to.ownerDocument.body && (hasKeyboard() || !to.matches(FIELD))) {
    to.focus({ preventScroll: true });
  }
};

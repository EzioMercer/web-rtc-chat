import type { Held } from './firstInView.ts';

// Puts a line of the list back where it was on screen, whatever grew or went above it: `before` is where it was (see
// firstInView), and how far the list was scrolled then (what it was scrolled since isn't undone). False if the line is
// gone.
export const holdInView = (list: HTMLElement, before: { held: Held | null; top: number }) => {
  if (!before.held?.element.isConnected) {
    return false;
  }

  const { element, top } = before.held;
  const now = element.getBoundingClientRect().top - list.getBoundingClientRect().top;
  const grown = now - top + list.scrollTop - before.top;

  if (grown) {
    list.scrollTop += grown;
  }

  return true;
};

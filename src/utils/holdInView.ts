// A line of a list, and how far below the top of what shows of the list it starts (px, less than 0: above it).
export type Held = { element: Element; top: number };

// Puts a line of a list back where it was on screen, whatever grew or went above it: `list` is what scrolls, `before`
// where the line was, and how far the list was scrolled then. What it was scrolled since isn't undone, unless nobody
// can have scrolled it (`exact`): the browser does when a list gets shorter than it was scrolled, also for a moment.
// False if the line is gone.
export const holdInView = (list: Element, before: { held: Held | null; top: number }, exact = false) => {
  if (!before.held?.element.isConnected) {
    return false;
  }

  const { element, top } = before.held;
  const now = element.getBoundingClientRect().top - list.getBoundingClientRect().top;
  const { scrollTop } = list;
  const grown = now - top + scrollTop - before.top;
  const to = (exact ? before.top : scrollTop) + grown;

  if (to !== scrollTop) {
    list.scrollTop = to;
  }

  return true;
};

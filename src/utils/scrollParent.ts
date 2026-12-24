// The nearest box around `element` that scrolls it up and down, or null for the page itself. An IntersectionObserver
// looks past the edge of only its own root (rootMargin): without this one, a list's own edge cuts everything off.
export const scrollParent = (element: Element): Element | null => {
  for (let box = element.parentElement; box; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) {
      return box;
    }
  }

  return null;
};

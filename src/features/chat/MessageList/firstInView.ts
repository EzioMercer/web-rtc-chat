// A line of the list, and how far below the top of what shows of the list it starts (px, less than 0: above it).
export type Held = { element: Element; top: number };

// The first of `elements`, one under another, of which something shows below `top`. Looked for by halves.
const firstBelow = (elements: HTMLCollection, top: number): Element | undefined => {
  let from = 0;
  let to = elements.length;

  while (from < to) {
    const middle = Math.floor((from + to) / 2);

    if (elements[middle].getBoundingClientRect().bottom <= top) {
      from = middle + 1;
    } else {
      to = middle;
    }
  }

  return elements[from];
};

// The first line in view of the list: a message, in its day. This runs at every step of a scroll, over a thousand
// messages: nothing is searched for in the page.
export const firstInView = (list: HTMLElement): Held | null => {
  const { top } = list.getBoundingClientRect();
  const first = firstBelow(list.children, top);
  // Above the days, a sign that older messages are being read.
  const day = first?.matches('section') ? first : first?.nextElementSibling;

  if (!day) {
    return null;
  }

  const line = firstBelow(day.children, top);
  // A day's label comes first in it and sticks to the top of the list.
  const element = line === day.firstElementChild ? day.children[1] : line;

  return element ? { element, top: element.getBoundingClientRect().top - top } : null;
};

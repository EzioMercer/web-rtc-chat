import { firstBelow } from '../../../utils/firstBelow.ts';
import type { Held } from '../../../utils/holdInView.ts';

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

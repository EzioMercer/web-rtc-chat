// The first of `elements`, one under another (or in rows), of which something shows below `top`. Looked for by halves.
export const firstBelow = <T extends Element>(elements: ArrayLike<T>, top: number): T | undefined => {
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

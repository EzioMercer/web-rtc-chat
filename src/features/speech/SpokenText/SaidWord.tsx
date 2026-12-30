import { type RefObject, useLayoutEffect, useState } from 'react';
import { rangeOf } from '../../../utils/rangeOf.ts';
import styles from './SpokenText.module.css';

type Props = {
  // What the text is in: the box is drawn there.
  around: RefObject<HTMLElement | null>;
  // The word: its place in the text.
  at: number;
  length: number;
};

type Box = { x: number; y: number; width: number; height: number };

// Where on the screen a word of the text in `element` is, from the element's corner.
const boxesOf = (element: HTMLElement, at: number, length: number): Box[] => {
  const text = element.querySelector('[data-text]');
  const range = text && rangeOf(text, at, length);

  if (!range) {
    return [];
  }

  const place = element.getBoundingClientRect();
  const end = text.getBoundingClientRect().bottom;

  return [...range.getClientRects()]
    .filter(({ top, width }) => width > 0 && top < end)
    .map(({ left, top, width, height }) => ({ x: left - place.left, y: top - place.top, width, height }));
};

// The word being said now, in a box behind it: drawn beside the text, not in it, so the text itself isn't drawn again
// with every word and stays selected as it is. A word over the end of a line has two; one under Show more has none.
export const SaidWord = ({ around, at, length }: Props) => {
  const [boxes, setBoxes] = useState<Box[]>([]);

  useLayoutEffect(() => {
    const element = around.current;

    if (!element) {
      return undefined;
    }

    const measure = () => setBoxes(boxesOf(element, at, length));

    // The bubble may become wider or narrower meanwhile.
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(element);

    return () => observer.disconnect();
  }, [around, at, length]);

  return boxes.map(({ x, y, width, height }) => (
    <span
      key={`${x} ${y}`}
      className={styles.said}
      style={{ width, height, transform: `translate(${x}px, ${y}px)` }}
      aria-hidden="true"
    />
  ));
};

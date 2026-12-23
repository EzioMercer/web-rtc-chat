type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

const middle = (box: Box) => (box.left + box.right) / 2;

// How much two boxes may overlap up and down and still be in different rows (px): edges, rounding.
const SLACK = 2;

// Where an arrow key, Home or End goes from the item at `from`, by where the items stand on the screen (in reading
// order, as in the page): to the side, the one before or after, on into the next row; up and down, the one straight
// above or below, or the nearest to that in the nearest row. Null for any other key, or when there is nothing that way.
export const nextByArrow = (boxes: Box[], from: number, key: string, rtl: boolean): number | null => {
  const at = boxes[from];
  const last = boxes.length - 1;

  if (key === 'Home' || key === 'End') {
    return last < 0 ? null : key === 'Home' ? 0 : last;
  }

  if (!at) {
    return null;
  }

  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const next = from + ((key === 'ArrowRight') === rtl ? -1 : 1);

    return next < 0 || next > last ? null : next;
  }

  if (key !== 'ArrowUp' && key !== 'ArrowDown') {
    return null;
  }

  // How far each lies that way: from one's edge to the other's.
  const away = (box: Box) => (key === 'ArrowDown' ? box.top - at.bottom : at.top - box.bottom) + SLACK;

  const beyond = boxes.flatMap((box, index) => (away(box) >= 0 ? [{ box, index, far: away(box) }] : []));

  if (!beyond.length) {
    return null;
  }

  const nearest = Math.min(...beyond.map(({ far }) => far));

  return beyond
    .filter(({ far }) => far <= nearest + SLACK)
    .reduce((best, one) => (
      Math.abs(middle(one.box) - middle(at)) < Math.abs(middle(best.box) - middle(at)) ? one : best)).index;
};

type Caret = { node: Node; offset: number } | null;

// Two names for the same: the standard one (Chrome 128, Firefox) and an older one (Chrome, Safari).
const caretAt = (x: number, y: number): Caret => {
  if ('caretPositionFromPoint' in document) {
    const caret = document.caretPositionFromPoint(x, y);

    return caret && { node: caret.offsetNode, offset: caret.offset };
  }

  const range = (document as { caretRangeFromPoint?: (x: number, y: number) => Range | null })
    .caretRangeFromPoint?.(x, y);

  return range ? { node: range.startContainer, offset: range.startOffset } : null;
};

// Which character of the text in `element` is at a point of the window (how many are before it); null: the point isn't
// on the text.
export const placeAtPoint = (element: Element, x: number, y: number): number | null => {
  const caret = caretAt(x, y);

  if (!caret || !element.contains(caret.node)) {
    return null;
  }

  const before = document.createRange();

  before.selectNodeContents(element);
  before.setEnd(caret.node, caret.offset);

  return before.toString().length;
};

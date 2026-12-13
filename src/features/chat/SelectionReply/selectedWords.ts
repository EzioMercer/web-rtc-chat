// Where the selection is in one message's words in `list`: the message's id (its bubble's data-id) and where the
// selected words start and end in its text (see MessageText's data-text), in UTF-16 units. Null when nothing is
// selected there, or when the selection reaches into the words of more than one message. Whatever else it covers in
// the same bubble (the quote above, the time) is left out: a mouse easily goes past the last word.
export const selectedWords = (list: HTMLElement, selection: Selection | null) => {
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const common = range.commonAncestorContainer;
  const inside = (common instanceof Element ? common : common.parentElement)?.closest('[data-text]');
  // Within one message's words, or else every message's words it touches.
  const texts = inside && list.contains(inside)
    ? [inside]
    : [...list.querySelectorAll('[data-text]')].filter(text => range.intersectsNode(text));
  let found: { text: Element; words: Range } | null = null;

  for (const text of texts) {
    const words = document.createRange();

    words.selectNodeContents(text);

    if (range.compareBoundaryPoints(Range.START_TO_START, words) > 0) {
      words.setStart(range.startContainer, range.startOffset);
    }

    if (range.compareBoundaryPoints(Range.END_TO_END, words) < 0) {
      words.setEnd(range.endContainer, range.endOffset);
    }

    if (words.toString().trim() !== '') {
      if (found) {
        return null;
      }

      found = { text, words };
    }
  }

  const id = found?.text.closest('[data-id]')?.getAttribute('data-id');

  if (!found || !id) {
    return null;
  }

  const before = document.createRange();

  before.selectNodeContents(found.text);
  before.setEnd(found.words.startContainer, found.words.startOffset);

  const start = before.toString().length;

  return { id, start, end: start + found.words.toString().length };
};

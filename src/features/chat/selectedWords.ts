import type { Span } from '../../core/search/types.ts';

// What of one text the ranges of a selection cover: each as its place in the text.
const within = (text: Element, range: Range): Span | null => {
  const words = document.createRange();

  words.selectNodeContents(text);

  if (range.compareBoundaryPoints(Range.START_TO_START, words) > 0) {
    words.setStart(range.startContainer, range.startOffset);
  }

  if (range.compareBoundaryPoints(Range.END_TO_END, words) < 0) {
    words.setEnd(range.endContainer, range.endOffset);
  }

  const length = words.toString().length;

  if (words.toString().trim() === '') {
    return null;
  }

  const before = document.createRange();

  before.selectNodeContents(text);
  before.setEnd(words.startContainer, words.startOffset);

  return { at: before.toString().length, length };
};

// Where the selection is in one message's words in `list`: the message's id (its bubble's data-id), its text's element
// (see MessageText's data-text) and the places of the selected words in it, in UTF-16 units: one, or several where the
// browser lets more be selected at once (Firefox, with Ctrl). Null when nothing is selected there, or when the
// selection reaches into the words of more than one message. Whatever else it covers in the same bubble (the quote
// above, the time) is left out: a mouse easily goes past the last word.
export const selectedWords = (list: HTMLElement, selection: Selection | null) => {
  if (!selection || selection.isCollapsed) {
    return null;
  }

  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i));
  const spans: Span[] = [];
  let found: Element | null = null;

  for (const range of ranges) {
    const common = range.commonAncestorContainer;
    const inside = (common instanceof Element ? common : common.parentElement)?.closest('[data-text]');
    // Within one message's words, or else every message's words it touches.
    const texts = inside && list.contains(inside)
      ? [inside]
      : [...list.querySelectorAll('[data-text]')].filter(text => range.intersectsNode(text));

    for (const text of texts) {
      const span = within(text, range);

      if (span) {
        if (found && found !== text) {
          return null;
        }

        found = text;
        spans.push(span);
      }
    }
  }

  const id = found?.closest('[data-id]')?.getAttribute('data-id');

  return found && id ? { id, text: found, spans } : null;
};

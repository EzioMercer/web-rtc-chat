// The characters `at` to `at + length` of the text in `element`, as a Range on the page; null when it is shorter.
export const rangeOf = (element: Element, at: number, length: number): Range | null => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let before = 0;
  let begun = false;

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = before + (node.nodeValue?.length ?? 0);

    if (!begun && at < end) {
      range.setStart(node, at - before);
      begun = true;
    }

    if (begun && at + length <= end) {
      range.setEnd(node, at + length - before);

      return range;
    }

    before = end;
  }

  return null;
};

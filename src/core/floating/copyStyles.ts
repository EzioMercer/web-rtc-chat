// A stylesheet of another origin (a browser extension's) can't be read, and isn't ours.
const textOf = (sheet: CSSStyleSheet) => {
  try {
    return [...sheet.cssRules].map(rule => rule.cssText).join('\n');
  } catch {
    return '';
  }
};

// The stylesheets each page has already.
const copied = new WeakMap<Document, WeakSet<CSSStyleSheet>>();

// Gives a page of another window the app's styles that aren't there yet: those of a part of the app come with it. They
// are copied as text rather than linked, so nothing is seen without them for a moment.
export const copyStyles = (page: Document) => {
  const has = copied.get(page) ?? new WeakSet();

  copied.set(page, has);
  [...document.styleSheets].filter(sheet => !has.has(sheet)).forEach((sheet) => {
    const style = page.createElement('style');

    // The chosen colour's keeps its name: another one chosen meanwhile replaces it (see showColors).
    style.id = sheet.ownerNode instanceof Element ? sheet.ownerNode.id : '';
    style.textContent = textOf(sheet);
    has.add(sheet);

    if (!style.id || !page.getElementById(style.id)) {
      page.head.append(style);
    }
  });
};

// A stylesheet of another origin (a browser extension's) can't be read, and isn't ours.
const textOf = (sheet: CSSStyleSheet) => {
  try {
    return [...sheet.cssRules].map(rule => rule.cssText).join('\n');
  } catch {
    return '';
  }
};

// Makes a floating window look like the app: it opens empty, without the app's styles, language or theme. The styles
// are copied as text rather than linked, so nothing is seen without them for a moment.
export const dressWindow = ({ document: page }: Window) => {
  const style = page.createElement('style');

  style.textContent = [...document.styleSheets].map(textOf).join('\n');
  page.head.append(style);
  page.title = document.title;
  [...document.documentElement.attributes].forEach(({ name, value }) => page.documentElement.setAttribute(name, value));
};

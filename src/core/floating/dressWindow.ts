import { APP_TITLE } from '../../utils/APP_TITLE.ts';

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
  [...document.styleSheets].forEach((sheet) => {
    const style = page.createElement('style');

    // The chosen colour's keeps its name: another one chosen meanwhile replaces it (see showColors).
    style.id = sheet.ownerNode instanceof Element ? sheet.ownerNode.id : '';
    style.textContent = textOf(sheet);
    page.head.append(style);
  });
  page.title = APP_TITLE;
  [...document.documentElement.attributes].forEach(({ name, value }) => page.documentElement.setAttribute(name, value));
};

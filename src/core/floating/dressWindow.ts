import { APP_TITLE } from '../../utils/APP_TITLE.ts';
import { copyStyles } from './copyStyles.ts';

// Makes a floating window look like the app: it opens empty, without the app's styles, language or theme.
export const dressWindow = ({ document: page }: Window) => {
  copyStyles(page);
  page.title = APP_TITLE;
  [...document.documentElement.attributes].forEach(({ name, value }) => page.documentElement.setAttribute(name, value));
};

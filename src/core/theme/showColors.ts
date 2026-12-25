import { floatingWindow } from '../floating/floatingWindow.ts';
import { COLORS_STYLE } from './config.ts';

// Puts the chosen colours' styles on the page, and into a call's floating window; with none (''), the app's own colours
// are back.
export const showColors = (css: string) => {
  [document, floatingWindow()?.document].forEach((page) => {
    const shown = page?.getElementById(COLORS_STYLE);

    if (!page || (shown?.textContent ?? '') === css) {
      return;
    }

    const style = shown ?? page.head.appendChild(page.createElement('style'));

    style.id = COLORS_STYLE;
    style.textContent = css;
  });
};

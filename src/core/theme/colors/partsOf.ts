import { eachLook } from './eachLook.ts';
import type { ColorParts, NamedColors } from './types.ts';

// What partsCss wrote, read back.
export const partsOf = (css: string): ColorParts => {
  const rules = [...css.slice(css.indexOf('{') + 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)];

  const colorsOf = (is: (selector: string) => boolean): NamedColors => Object.fromEntries(rules
    .filter(([, selector]) => is(selector) && !selector.endsWith('[data-colors]'))
    .flatMap(([, , body]) => body.split(';').map((line) => {
      const [name, color] = line.split(':');

      return [name, color];
    })));

  return {
    core: colorsOf(selector => selector === ':root:root'),
    looks: eachLook(look => colorsOf(selector => selector.includes(`"${look}"`))),
  };
};

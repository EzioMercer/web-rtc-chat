import { coreColors } from './coreColors.ts';

// Nothing longer or with other characters is a colour: no quotes, semicolons, braces, comments or escapes.
const CHARACTERS = /^[\w\s#%.,()/+-]{1,200}$/;

const FUNCTIONS = /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)$/i;

// They take a colour from somewhere else on the page.
const BORROWED = /\b(inherit|initial|unset|revert|revert-layer|currentcolor)\b/i;

// Whether a value from a colour file is a plain colour the browser knows, with core colours by name (var(--blue-70)) if
// it may have them. Nothing else gets through: a stranger's file could otherwise have the page load a picture from
// their server (url()), and see from where and when the app is used.
export const isColorValue = (value: string, names: boolean) => {
  const plain = value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (all, name: string) => (
    names && Object.hasOwn(coreColors, name) ? '#000' : all));

  return CHARACTERS.test(value)
    && !BORROWED.test(plain)
    && [...plain.matchAll(/([\w-]*)\(/g)].every(([, name]) => FUNCTIONS.test(name))
    // The browser would close what a file left open, but here it goes in the middle of other styles.
    && plain.split('(').length === plain.split(')').length
    && CSS.supports('color', plain);
};

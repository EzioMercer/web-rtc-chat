import { readFileSync } from 'node:fs';

type Rgb = [number, number, number];

const read = (file: string) => readFileSync(new URL(`../../../src/styles/${file}`, import.meta.url), 'utf8');

// The custom properties a style file sets.
const properties = (css: string) => Object.fromEntries(
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
);

const FIXED = { ...properties(read('colors.css')), ...properties(read('media.css')) };

export const themeNames = (look: string) => Object.keys(properties(read(`themes/${look}.css`)));

export const themeFile = (look: string) => read(`themes/${look}.css`);

const parts = (color: string): Rgb => {
  const hex = color.startsWith('#') && (color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color);

  if (hex) {
    return [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
  }

  const numbers = color.match(/[\d.]+/g);

  if (!color.startsWith('rgb') || !numbers) {
    throw new Error(`Not a colour: ${color}`);
  }

  return numbers.slice(0, 3).map(Number) as Rgb;
};

// What the styles of a chosen colour (colorsCss) set in a theme: the core colours, then the names of the theme.
const chosenIn = (look: string, css: string) => {
  const rules = [...css.replace(/^@media [^{]+\{/, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];

  const set = (is: (selector: string) => boolean) => Object.assign({}, ...rules
    .filter(([, selector]) => is(selector))
    .map(([, , body]) => properties(`${body};`))) as Record<string, string>;

  return { core: set(selector => selector === ':root:root'), own: set(selector => selector.includes(`"${look}"`)) };
};

// A name of a theme (or a core colour) as the colour it ends up being, with the styles of a chosen colour or without.
export const themeColor = (look: string, css = '') => {
  const { core, own } = chosenIn(look, css);
  const names: Record<string, string> = { ...FIXED, ...core, ...properties(read(`themes/${look}.css`)), ...own };

  const resolve = (value: string): string => {
    const name = /^var\((--[\w-]+)\)$/.exec(value)?.[1];

    return name === undefined ? value : resolve(names[name] ?? `missing ${name}`);
  };

  return (name: string) => resolve(names[`--${name}`] ?? `missing --${name}`);
};

const light = (color: string) => {
  const [r, g, b] = parts(color).map((part) => {
    const value = part / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// WCAG's contrast between two colours: 1 (the same) to 21 (black on white).
export const contrast = (a: string, b: string) => {
  const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);

  return (bright + 0.05) / (dark + 0.05);
};

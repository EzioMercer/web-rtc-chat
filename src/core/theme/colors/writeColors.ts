import colors from '../../../styles/colors.css?raw';
import { NOT_COLORS } from './config.ts';
import { eachLook } from './eachLook.ts';
import { themeFiles } from './themeFiles.ts';
import type { ColorParts, NamedColors } from './types.ts';

const ABOUT = `/* The colours of P2P Chat. Change the ones you want, then open this file in the app: Settings,
   Appearance, Open a colour file. Lines you take out stay as in the app. Only colours are read from the file (#ffe14d,
   rgb(255 225 77), gold, or a core colour by its name: var(--amber-40)); everything else in it does nothing. */`;

const LINE = /^\s*(--[\w-]+):/;

// One of our style files with other colours in it.
const withColors = (css: string, changed: NamedColors) => {
  const lines = css.trim().split('\n').filter(line => !NOT_COLORS.test(line.trim()) && !line.includes('color-scheme:'));
  const names = new Set(lines.map(line => LINE.exec(line)?.[1]));

  const written = (name: string) => `  ${name}: ${changed[name]};`;

  const all = lines.map((line) => {
    const name = LINE.exec(line)?.[1];

    return name && Object.hasOwn(changed, name) ? written(name) : line;
  });

  // A core colour that one theme has differently.
  const others = Object.keys(changed).filter(name => !names.has(name)).map(written);

  return [...all.slice(0, -1), ...others, ...all.slice(-1)].join('\n').replace(/\{\n\n/g, '{\n').replace(/\n{3,}/g, '\n\n');
};

// A colour file: every colour of the app by name, as it is now, made of our own style files with what they say about
// each. For readColors to open again once changed.
export const writeColors = ({ core, looks }: ColorParts) => `${[
  ABOUT,
  withColors(colors, core),
  ...Object.values(eachLook(look => withColors(themeFiles[look], looks[look]))),
].join('\n\n')}\n`;

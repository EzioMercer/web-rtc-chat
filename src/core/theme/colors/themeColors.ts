import { NOT_COLORS } from './config.ts';
import { eachLook } from './eachLook.ts';
import { themeFiles } from './themeFiles.ts';
import type { NamedColors } from './types.ts';

const COMMENTS = /\/\*[\s\S]*?\*\//g;

// The colours of each of the app's own themes, as its file says them ("var(--blue-70)").
export const themeColors = eachLook((look): NamedColors => Object.fromEntries(
  [...themeFiles[look].replace(COMMENTS, '').matchAll(/(--[\w-]+):\s*([^;]+);/g)]
    .map(([, name, color]) => [name, color])
    .filter(([name]) => !NOT_COLORS.test(name)),
));

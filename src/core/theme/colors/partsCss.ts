import { Look } from '../types.ts';
import { coreColors } from './coreColors.ts';
import type { ColorParts, NamedColors } from './types.ts';

const rule = (selector: string, colors: NamedColors) => {
  const lines = Object.entries(colors).map(([name, color]) => `${name}:${color}`);

  return lines.length ? `${selector}{${lines.join(';')}}` : '';
};

// Twice the attribute, so it wins over the theme's own file wherever each of them is in the page.
const themed = (look: Look) => `[data-theme][data-theme="${look}"]`;

// The page's styles for other colours than the app's own, on one line (it is saved so: see saveTheme). A palette forced
// by the system stays the system's. In the themes named in `weak`, where they are hard to read, the windows that lead
// back out of them (Dialog's ownColors, marked data-colors) keep the app's own.
export const partsCss = ({ core, looks }: ColorParts, weak: Look[] = []) => {
  const own = Object.fromEntries(Object.keys(core).map(name => [name, coreColors[name]]));

  return `@media (forced-colors:none){${[
    rule(':root:root', core),
    ...Object.values(Look).flatMap(look => (weak.includes(look)
      ? [rule(`${themed(look)}:not([data-colors])`, looks[look]), rule(`${themed(look)}[data-colors]`, own)]
      : [rule(themed(look), looks[look])])),
  ].join('')}}`;
};

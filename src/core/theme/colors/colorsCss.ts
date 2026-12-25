import { Look } from '../types.ts';
import { PANELS, SHAPE_CONTRAST } from './config.ts';
import { contrast } from './contrast.ts';
import { coreColors } from './coreColors.ts';
import { exactColors } from './exactColors.ts';
import { followingColors } from './followingColors.ts';
import type { NamedColors } from './types.ts';

const rule = (selector: string, colors: NamedColors) => (
  `${selector}{${Object.entries(colors).map(([name, color]) => `${name}:${color}`).join(';')}}`
);

// Twice the attribute, so it wins over the theme's own file wherever each of them is in the page.
const themed = (look: Look) => `[data-theme][data-theme="${look}"]`;

// The styles that give the whole app a chosen colour, on one line (it is saved so: see saveTheme). Every theme is drawn
// in shades made from it. Light and dark also have the colour itself, on buttons and our bubbles; with higher contrast
// the shades are used there too, as on many colours neither white nor black words reach 7 to 1. A palette forced by the
// system stays the system's.
export const colorsCss = (chosen: string) => {
  const following = followingColors(chosen);
  const names = { ...coreColors, ...following };

  // Where a button is nearly as light or dark as what it lies on, it gets a line around it.
  const lined = PANELS.filter(([, name]) => contrast(names[name], chosen) < SHAPE_CONTRAST).map(([look]) => look);

  return `@media (forced-colors:none){${[
    rule(':root:root', following),
    rule(`${themed(Look.Light)},${themed(Look.Dark)}`, exactColors(chosen)),
    ...lined.map(look => rule(themed(look), { '--stroke-button-accent': 'var(--stroke-accent)' })),
  ].join('')}}`;
};

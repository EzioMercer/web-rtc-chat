import { Look } from '../types.ts';
import { PANELS, SHAPE_CONTRAST } from './config.ts';
import { contrast } from './contrast.ts';
import { coreColors } from './coreColors.ts';
import { exactColors } from './exactColors.ts';
import { followingColors } from './followingColors.ts';
import { themeColors } from './themeColors.ts';
import type { ColorParts } from './types.ts';

// What gives the whole app a chosen colour. Every theme is drawn in shades made from it. Light and dark also have the
// colour itself, on buttons and our bubbles; with higher contrast the shades are used there too, as on many colours
// neither white nor black words reach 7 to 1.
export const chosenColors = (chosen: string): ColorParts => {
  const core = followingColors(chosen);
  const names = { ...coreColors, ...core };
  const exact = exactColors(chosen);

  // Where a button is nearly as light or dark as what it lies on, it gets a line around it.
  const [light, dark] = PANELS.map(([look, panel]) => (contrast(names[panel], chosen) < SHAPE_CONTRAST
    ? { ...exact, '--stroke-button-accent': themeColors[look]['--stroke-accent'] }
    : exact));

  return {
    core,
    looks: { [Look.Light]: light, [Look.Dark]: dark, [Look.LightContrast]: {}, [Look.DarkContrast]: {} },
  };
};

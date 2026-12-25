import { OWN_COLOR } from '../config.ts';
import { FOLLOWING, MOST_STRENGTH } from './config.ts';
import { coreColors } from './coreColors.ts';
import { lightOf } from './lightOf.ts';
import { luminance } from './luminance.ts';
import { oklchOf } from './oklchOf.ts';
import { shade } from './shade.ts';
import type { NamedColors } from './types.ts';

// The core colours made from a chosen one: each as bright as ours, so every contrast the themes were made with stays,
// in the chosen hue and as much stronger or weaker than ours as the chosen colour is than our own blue. Greys never get
// a stronger tint than ours. White and black stay.
export const followingColors = (chosen: string): NamedColors => {
  const { chroma, hue } = oklchOf(chosen);
  const strength = Math.min(MOST_STRENGTH, chroma / oklchOf(OWN_COLOR).chroma);

  return Object.fromEntries(Object.entries(coreColors)
    .filter(([name, color]) => FOLLOWING.test(name) && color !== '#ffffff' && color !== '#000000')
    .map(([name, color]) => {
      const strong = name.startsWith('--blue-') ? strength : Math.min(1, strength);

      return [name, shade(luminance(lightOf(color)), oklchOf(color).chroma * strong, hue)];
    }));
};

import { hexOf } from './hexOf.ts';
import { lightOfOklch } from './lightOfOklch.ts';
import { luminance } from './luminance.ts';
import type { Light } from './types.ts';

// Halvings: enough for the last digit of a hex colour.
const TRIES = 20;

// Halves a range again and again, towards where `more` stops being true.
const search = (from: number, to: number, more: (value: number) => boolean) => {
  let [low, high] = [from, to];

  for (let i = 0; i < TRIES; i += 1) {
    const middle = (low + high) / 2;

    if (more(middle)) {
      low = middle;
    } else {
      high = middle;
    }
  }

  return low;
};

const canShow = (light: Light) => light.every(amount => amount >= -1e-4 && amount <= 1 + 1e-4);

// A shade of a colour of the rainbow (`hue`) exactly as bright as asked (WCAG's luminance), so its contrast with
// anything is known whatever the hue; as strong as asked, or as a screen can show that bright.
export const shade = (bright: number, chroma: number, hue: number) => {
  const as = (strong: number) => {
    const at = (lightness: number) => lightOfOklch({ lightness, chroma: strong, hue });

    return at(search(0, 1, lightness => luminance(at(lightness)) < bright));
  };

  const asked = as(chroma);

  return hexOf(canShow(asked) ? asked : as(search(0, chroma, strong => canShow(as(strong)))));
};

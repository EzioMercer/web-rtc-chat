import { lightOf } from './lightOf.ts';
import { luminance } from './luminance.ts';

// WCAG's contrast between two hex colours: 1 (the same) to 21 (black on white).
export const contrast = (one: string, other: string) => {
  const [dark, bright] = [one, other].map(color => luminance(lightOf(color))).sort((a, b) => a - b);

  return (bright + 0.05) / (dark + 0.05);
};

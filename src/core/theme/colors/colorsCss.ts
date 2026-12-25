import { chosenColors } from './chosenColors.ts';
import { partsCss } from './partsCss.ts';

// The page's styles for a chosen colour. Everything can be read in it, so no window needs the app's own.
export const colorsCss = (chosen: string) => partsCss(chosenColors(chosen));

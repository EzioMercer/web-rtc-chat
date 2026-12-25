import type { Light } from './types.ts';

// How bright amounts of light are together, as WCAG counts it: 0 (black) to 1 (white).
export const luminance = ([red, green, blue]: Light) => 0.2126 * red + 0.7152 * green + 0.0722 * blue;

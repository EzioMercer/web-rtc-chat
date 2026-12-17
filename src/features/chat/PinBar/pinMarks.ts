import { PIN_MARKS } from '../config.ts';

// Where the bar's window of lines sits on the strip, one line per pin (newest first): `first`, the line at its top
// edge, in lines, and `count`, how many lines it is high. With more pins than fit, the lit line stays in the middle, so
// the window sits half a line into the strip and the lines cut at its edges show there are more; at either end of the
// strip it rests flush against it, with nothing beyond to show.
export const pinMarks = (index: number, total: number) => ({
  first: Math.max(0, Math.min(index - (PIN_MARKS - 1) / 2, total - PIN_MARKS)),
  count: Math.min(total, PIN_MARKS),
});

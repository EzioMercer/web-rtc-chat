import { PIN_MARKS } from '../config.ts';

// Which pins the bar's lines stand for: the first one's place in the list (newest first) and how many. The pin shown
// keeps its line in view: it moves down to the last line, then the lines move along with it, and back to the top after
// the oldest.
export const pinMarks = (index: number, total: number) => ({
  first: Math.max(0, Math.min(index - (PIN_MARKS - 1), total - PIN_MARKS)),
  count: Math.min(total, PIN_MARKS),
});

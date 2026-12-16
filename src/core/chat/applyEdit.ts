import type { EditChange } from './types.ts';

// `text` with an edit's changes made (see EditChange), or null if they don't fit it: out of order, overlapping, or
// cutting words that aren't there. Only a bug or a cheating app makes such an edit; it is then left out.
export const applyEdit = (text: string, changes: EditChange[]): string | null => {
  let result = '';
  let from = 0;

  for (const { at, cut, add } of changes) {
    if (at < from || text.slice(at, at + cut.length) !== cut) {
      return null;
    }

    result += text.slice(from, at) + add;
    from = at + cut.length;
  }

  return result + text.slice(from);
};

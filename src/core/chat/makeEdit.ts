import { EDIT_COMPARE_LIMIT } from './config.ts';
import type { EditChange } from './types.ts';

// Words, runs of spaces and new lines, and each other sign on its own: what an edit is compared by.
const TOKENS = /[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]/gu;

const tokensOf = (text: string) => text.match(TOKENS) ?? [];

// What changed from `before` to `after`, word by word (see EditChange): as few words as possible changed, and of
// identical words next to a change the first is kept ("buy milk" -> "buy milk milk" adds the second one). Empty when
// nothing changed.
export const makeEdit = (before: string, after: string): EditChange[] => {
  const old = tokensOf(before);
  const next = tokensOf(after);
  let head = 0;

  while (head < old.length && head < next.length && old[head] === next[head]) {
    head += 1;
  }

  let tail = 0;

  while (tail < old.length - head && tail < next.length - head
    && old[old.length - 1 - tail] === next[next.length - 1 - tail]) {
    tail += 1;
  }

  const a = old.slice(head, old.length - tail);
  const b = next.slice(head, next.length - tail);
  const start = old.slice(0, head).join('').length;

  if (!a.length && !b.length) {
    return [];
  }

  if (a.length * b.length > EDIT_COMPARE_LIMIT) {
    return [{ at: start, cut: a.join(''), add: b.join('') }];
  }

  // lcs[i][j]: how many tokens a[i..] and b[j..] have in common, in order.
  const width = b.length + 1;
  const lcs = new Uint32Array((a.length + 1) * width);

  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i * width + j] = a[i] === b[j]
        ? lcs[(i + 1) * width + j + 1] + 1
        : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
    }
  }

  const changes: EditChange[] = [];
  let at = start;
  let cut = '';
  let add = '';
  let i = 0;
  let j = 0;

  const close = () => {
    if (cut || add) {
      changes.push({ at: at - cut.length, cut, add });
      cut = '';
      add = '';
    }
  };

  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j] && lcs[i * width + j] === lcs[(i + 1) * width + j + 1] + 1) {
      close();
      at += a[i].length;
      i += 1;
      j += 1;
    } else if (j < b.length && (i === a.length || lcs[i * width + j + 1] >= lcs[(i + 1) * width + j])) {
      add += b[j];
      j += 1;
    } else {
      cut += a[i];
      at += a[i].length;
      i += 1;
    }
  }

  close();

  return changes;
};

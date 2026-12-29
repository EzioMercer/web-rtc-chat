import type { MessageRow } from '../../../src/core/storage/engineTypes.ts';

// A text of ours as it is saved: `n`: its place in its chat, and its time.
export const textRow = (id: string, n: number, text: string): MessageRow => {
  const at = 1_700_000_000_000 + n;

  return { id, pos: n, at, shelves: 0, data: JSON.stringify({ kind: 0, id, from: 'me', at, text }) };
};

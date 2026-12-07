import type { Message } from './types.ts';

// The loaded stretch of a chat that holds message `index` (see ChatState.gaps): the messages from the last one with
// unloaded ones before it up to the next such one, as [start, end). Nothing saved lies between two of them.
export const stretchOf = (messages: Message[], gaps: string[] | undefined, index: number): [number, number] => {
  const marks = new Set(gaps);
  let start = Math.max(0, Math.min(index, messages.length - 1));
  let end = start + 1;

  while (start > 0 && !marks.has(messages[start].id)) {
    start -= 1;
  }

  while (end < messages.length && !marks.has(messages[end].id)) {
    end += 1;
  }

  return [start, Math.min(end, messages.length)];
};

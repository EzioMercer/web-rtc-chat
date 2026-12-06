import type { Message } from './types.ts';

// Where message `id` is in a chat (-1 if it isn't), looked for from the end: what is looked up by id (a confirmation,
// a move, what waits) is nearly always recent.
export const messageIndex = (list: Message[] | undefined, id: string): number => {
  for (let i = (list?.length ?? 0) - 1; i >= 0; i -= 1) {
    if (list?.[i].id === id) {
      return i;
    }
  }

  return -1;
};

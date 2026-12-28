import type { Shelf } from '../chat/Shelf.ts';
import { data } from '../storage/data.ts';

// The times of the first and last messages saved in `chat`, or on its list `shelf` (in its order), or null when nothing
// is.
export const savedSpan = async (chat: string, shelf?: Shelf): Promise<{ first: number; last: number } | null> => {
  const [[first], [last]] = shelf === undefined
    ? [await data.messagesAfter(chat, null, 1), await data.lastMessages(chat, 1)]
    : [await data.shelfAfter(chat, shelf, null, 1), await data.shelfBefore(chat, shelf, null, 1)];

  return first && last ? { first: Math.min(first.at, last.at), last: Math.max(first.at, last.at) } : null;
};

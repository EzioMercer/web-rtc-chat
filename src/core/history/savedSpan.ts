import { data } from '../storage/data.ts';

// The times of the first and last messages saved in `chat` (in its order), or null when nothing is.
export const savedSpan = async (chat: string): Promise<{ first: number; last: number } | null> => {
  const [first] = await data.messagesAfter(chat, null, 1);
  const [last] = await data.lastMessages(chat, 1);

  return first && last ? { first: Math.min(first.at, last.at), last: Math.max(first.at, last.at) } : null;
};

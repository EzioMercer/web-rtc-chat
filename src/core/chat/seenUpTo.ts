import { messageIndex } from './messageIndex.ts';
import type { Message, SeenPoint } from './types.ts';

// Whether `message` is at or before `point` in its chat `list`: by time, which only goes forward in a chat (see
// pushMessage), and among messages of the same time by place while the point is loaded (else they count as before it).
export const seenUpTo = (list: Message[] | undefined, message: Message, point: SeenPoint): boolean => {
  if (message.at !== point.at) {
    return message.at < point.at;
  }

  const end = messageIndex(list, point.id);

  return end < 0 || messageIndex(list, message.id) <= end;
};

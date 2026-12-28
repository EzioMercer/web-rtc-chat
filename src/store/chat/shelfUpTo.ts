import type { Message } from '../../core/chat/types.ts';

// Where what comes after the part of a list that ends with message `id` starts among its loaded messages: right after
// that message or, once it is gone from the list (deleted), at the first one written later.
export const shelfUpTo = (loaded: readonly Message[], { id, at }: Pick<Message, 'id' | 'at'>): number => {
  const index = loaded.findIndex(message => message.id === id);

  if (index >= 0) {
    return index + 1;
  }

  const later = loaded.findIndex(message => message.at > at);

  return later < 0 ? loaded.length : later;
};

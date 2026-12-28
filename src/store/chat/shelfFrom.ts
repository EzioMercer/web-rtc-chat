import type { Message } from '../../core/chat/types.ts';

// Where the part of a list that starts with message `id` starts among its loaded messages: at that message or, once it
// is gone from the list (deleted), at the first one from its time on.
export const shelfFrom = (loaded: readonly Message[], { id, at }: Pick<Message, 'id' | 'at'>): number => {
  const index = loaded.findIndex(message => message.id === id);
  const from = index < 0 ? loaded.findIndex(message => message.at >= at) : index;

  return from < 0 ? loaded.length : from;
};

import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';

// The messages of chat `key` that still need something done (see ChatState.waiting), in the chat's order: the order
// they were written in, which is the order they go in.
export const waitingMessages = (chat: ChatState, key: string): Message[] => {
  const list = chat.conversations[key] ?? [];

  return (chat.waiting[key] ?? [])
    .map(id => messageIndex(list, id))
    .filter(index => index >= 0)
    .sort((a, b) => a - b)
    .map(index => list[index]);
};

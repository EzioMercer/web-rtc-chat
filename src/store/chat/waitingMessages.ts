import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';

// The messages of chat `key` that still need something done (see ChatState.waiting), oldest first: the order they
// were written in, which is the order they go in.
export const waitingMessages = (chat: ChatState, key: string): Message[] => {
  const list = chat.conversations[key];

  return (chat.waiting[key] ?? [])
    .map(id => list?.[messageIndex(list, id)])
    .filter((message): message is Message => message !== undefined)
    .sort((a, b) => a.at - b.at);
};

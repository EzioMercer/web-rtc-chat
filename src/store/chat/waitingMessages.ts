import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { Chat, Message } from '../../core/chat/types.ts';

// The messages of a chat that still need something done (see Chat.waiting), in the chat's order: the order they were
// written in, which is the order they go in.
export const waitingMessages = ({ messages, waiting }: Chat): Message[] => waiting
  .map(id => messageIndex(messages, id))
  .filter(index => index >= 0)
  .sort((a, b) => a - b)
  .map(index => messages[index]);

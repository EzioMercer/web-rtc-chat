import type { ChatState } from '../../store/chat/types.ts';
import { chatSnapshot } from './chatSnapshot.ts';
import type { ChatSnapshot } from './types.ts';

// Every chat of `chat` as it would be saved now (see chatSnapshot).
export const chatSnapshots = (chat: ChatState): Record<string, ChatSnapshot> => Object.fromEntries(
  [...new Set([...Object.keys(chat.conversations), ...Object.keys(chat.waiting)])]
    .map(key => [key, chatSnapshot(chat, key)]),
);

import type { ChatState, Message } from '../../store/chat/types.ts';
import type { ChatSnapshot } from './types.ts';

// The same empty lists each time, so a chat that stays empty is never saved again (see historySaver).
const NO_MESSAGES: Message[] = [];
const NOT_WAITING: string[] = [];

// Chat `key` as it would be saved now: its messages and its waiting list.
export const chatSnapshot = (chat: ChatState, key: string): ChatSnapshot => ({
  messages: chat.conversations[key] ?? NO_MESSAGES,
  waiting: chat.waiting[key] ?? NOT_WAITING,
});

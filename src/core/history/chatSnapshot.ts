import type { ChatState, Message } from '../chat/types.ts';
import type { ChatSnapshot } from './types.ts';

// The same empty lists each time, so a chat that stays empty is never saved again (see historySaver).
const NO_MESSAGES: Message[] = [];
const NONE: string[] = [];

// Chat `key` as it would be saved now: its loaded messages, its waiting list, what is unread in it, its pins and
// which of their messages are still to be told as seen.
export const chatSnapshot = (chat: ChatState, key: string): ChatSnapshot => ({
  messages: chat.conversations[key] ?? NO_MESSAGES,
  waiting: chat.waiting[key] ?? NONE,
  unread: chat.unread[key],
  pins: chat.pins[key],
  telling: chat.telling[key],
  gaps: chat.gaps[key] ?? NONE,
});

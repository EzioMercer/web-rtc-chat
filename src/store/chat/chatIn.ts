import { newChat } from '../../core/chat/newChat.ts';
import type { Chat, ChatState } from '../../core/chat/types.ts';

// Chat `key`, to change it: a new one if nothing was ever in it. (To read it, see chatOf.)
export const chatIn = (state: ChatState, key: string): Chat => (state[key] ??= newChat());

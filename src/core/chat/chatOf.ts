import { newChat } from './newChat.ts';
import type { Chat, ChatState } from './types.ts';

// Always the same one, so what is read from it can be selected as it is, and a chat that stays empty is never saved.
const EMPTY = newChat();

// Chat `key` as it is now, to read: one nothing was ever in is an empty one.
export const chatOf = (chats: ChatState, key: string): Chat => chats[key] ?? EMPTY;

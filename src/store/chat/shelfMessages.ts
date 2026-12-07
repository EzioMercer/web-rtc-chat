import { chatShelves } from '../../core/chat/chatShelves.ts';
import type { Shelf } from '../../core/chat/Shelf.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';

const NONE: Message[] = [];

// The messages of chat `key` on list `shelf` (see chatShelves), in the chat's order. The same array until the chat
// changes, so it can be selected as it is.
export const shelfMessages = (chat: ChatState, key: string, shelf: Shelf): Message[] => chatShelves(
  chat.conversations[key] ?? NONE,
)[shelf];

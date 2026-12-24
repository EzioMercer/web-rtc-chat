import { chatOf } from '../../core/chat/chatOf.ts';
import { chatShelves } from '../../core/chat/chatShelves.ts';
import type { Shelf } from '../../core/chat/Shelf.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';

// The messages of chat `key` on list `shelf` (see chatShelves), in the chat's order. The same array until the chat
// changes, so it can be selected as it is.
export const shelfMessages = (chats: ChatState, key: string, shelf: Shelf): Message[] => chatShelves(
  chatOf(chats, key).messages,
)[shelf];

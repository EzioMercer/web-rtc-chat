import { chatOf } from '../../core/chat/chatOf.ts';
import { newestAt } from '../../core/chat/newestAt.ts';
import type { ChatState } from '../../core/chat/types.ts';
import type { Contact } from '../../core/contacts/types.ts';
import { hasMessages } from '../chat/hasMessages.ts';

// The chats in the chat list, newest message first: only those with messages, and the open one (a new contact's, or
// one opened from Contacts, stays while it is open, on top while it has nothing in it). The others are in Contacts.
// Chats whose newest messages joined at the same moment keep the contacts' order.
export const chatList = (contacts: Contact[], chat: ChatState, selected: string | null) => contacts
  .filter(contact => contact.id === selected || hasMessages(chatOf(chat, contact.id)))
  .map(contact => ({ contact, at: newestAt(chatOf(chat, contact.id).messages) ?? Infinity }))
  .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at))
  .map(({ contact }) => contact);

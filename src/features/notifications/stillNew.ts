import { chatOf } from '../../core/chat/chatOf.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';
import { isSnoozed } from '../../core/contacts/isSnoozed.ts';
import type { Contact } from '../../core/contacts/types.ts';
import { countsAsUnread } from '../../store/chat/countsAsUnread.ts';
import type { NewsItem } from './types.ts';

export type StillNew = NewsItem & { message: Message };

// What is left to tell of `items`: not what was deleted since, nor what is in a chat snoozed since, nor, when `looking`
// (the user is in the app), what they have seen by now. While they are elsewhere a message can count as seen (the chat
// is open in a window beside), but that doesn't say they looked.
export const stillNew = (
  items: NewsItem[],
  { chat: chats, contacts }: { chat: ChatState; contacts: { list: Contact[] } },
  time: number,
  looking: boolean,
): StillNew[] => items.flatMap((item) => {
  const { messages, unread: { from } } = chatOf(chats, item.chat);
  const contact = contacts.list.find(({ id }) => id === item.chat);
  const index = messageIndex(messages, item.id);

  if (index < 0 || !countsAsUnread(messages[index]) || (contact && isSnoozed(contact, time))) {
    return [];
  }

  return looking && (from === undefined || index < messageIndex(messages, from))
    ? []
    : [{ ...item, message: messages[index] }];
});

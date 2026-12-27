import type { Contact } from '../../core/contacts/types.ts';
import { isSnoozed } from '../../core/contacts/isSnoozed.ts';
import { countsAsUnread } from '../../store/chat/countsAsUnread.ts';
import type { Arrived } from './arrivedSince.ts';
import type { NewsItem } from './types.ts';

// What of what came is worth a notification: the other side's messages, but none from a snoozed chat. Reactions, edits,
// pins and the app's own notes never are. In the order they came, whichever the chat.
export const newsIn = (arrived: Arrived, contacts: Contact[], time: number): NewsItem[] => (
  [...arrived].flatMap(([chat, messages]) => {
    const contact = contacts.find(({ id }) => id === chat);

    return contact && isSnoozed(contact, time)
      ? []
      : messages.filter(countsAsUnread).map(({ id, at }) => ({ chat, id, at }));
  }).sort((a, b) => a.at - b.at).map(({ chat, id }) => ({ chat, id }))
);

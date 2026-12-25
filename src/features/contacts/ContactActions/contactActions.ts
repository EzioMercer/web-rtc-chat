import { isSnoozed } from '../../../core/contacts/isSnoozed.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { ContactAction } from './ContactAction.ts';

// What a chat's menu offers, or the bar of several selected chats (see ChatPickBar), in the menu's order: everything
// that can be done with one can be done with several, but for Contact info and Rename. With several, an action that
// turns something on is offered while any of them lacks it, and does it to those (Block blocks those not blocked yet);
// its opposite only once all of them have it. `unread`: whether any of their chats is unread. `time`: now (a snooze
// ends by itself).
export const contactActions = (contacts: Contact[], unread: boolean, time: number) => {
  if (!contacts.length) {
    return [];
  }

  const one = contacts.length === 1;

  return [
    ...(one ? [ContactAction.Info] : []),
    unread ? ContactAction.Read : ContactAction.Unread,
    ...(one ? [ContactAction.Rename] : []),
    contacts.every(contact => contact.favourite) ? ContactAction.Unfavourite : ContactAction.Favourite,
    contacts.every(contact => isSnoozed(contact, time)) ? ContactAction.Unsnooze : ContactAction.Snooze,
    contacts.every(contact => contact.archived) ? ContactAction.Unarchive : ContactAction.Archive,
    ContactAction.RemoveChat,
    contacts.every(contact => contact.blocked) ? ContactAction.Unblock : ContactAction.Block,
    ContactAction.Delete,
  ];
};

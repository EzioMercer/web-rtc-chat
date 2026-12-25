import type { ContactsState } from '../../core/contacts/types.ts';

// Whether contact `id` lets us delete their messages from their device too, as they last told us (false for anything
// that isn't a contact, like the manual connection).
export const letsDelete = (contacts: ContactsState, id: string) => (
  contacts.list.some(contact => contact.id === id && contact.letsDelete)
);

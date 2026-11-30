import type { ContactsState } from './types.ts';

// Whether we blocked contact `id` (false for anything that isn't a contact, like the manual connection).
export const isBlocked = (contacts: ContactsState, id: string) => (
  contacts.list.some(contact => contact.id === id && contact.blocked)
);

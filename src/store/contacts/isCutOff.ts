import type { ContactsState } from '../../core/contacts/types.ts';

// Whether contact `id` is blocked with nothing left to tell them: then we neither listen on their mailboxes, connect
// to them nor hear them. A blocked contact whose Delete chat for everyone isn't confirmed yet is still reached, for
// that alone (see sessionOpened, handleControlMessage), until they confirm it.
export const isCutOff = (contacts: ContactsState, id: string) => (
  contacts.list.some(contact => contact.id === id && contact.blocked && contact.clearChat === undefined)
);

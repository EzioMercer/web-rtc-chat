import { NOTES_KEY } from '../../core/chat/config.ts';
import type { ContactsState } from '../../core/contacts/types.ts';

// Whether chat `key` is kept on this device: a contact's, or Notes. The manual connection's isn't.
export const isSavedChat = (contacts: ContactsState, key: string) => key === NOTES_KEY
  || contacts.list.some(contact => contact.id === key);

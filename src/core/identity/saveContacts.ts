import type { Contact } from '../../store/contacts/types.ts';
import { isSaving } from '../history/isSaving.ts';
import { data } from '../storage/data.ts';
import { contactsWrites } from './contactsWrites.ts';

// Saves the contact list and our keys for them, together. Temporary identities save nothing.
export const saveContacts = async (contacts: Contact[]) => {
  if (isSaving()) {
    await data.write(contactsWrites(contacts));
  }
};

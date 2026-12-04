import type { Sealed } from '../crypto/types.ts';
import type { Contact } from '../../store/contacts/types.ts';
import { type Change, ValueName } from '../storage/engineTypes.ts';
import { setValue } from '../storage/setValue.ts';
import { contactKeys } from './contactKeys.ts';

// The changes that save the contact list and our key for each of them (already encrypted, see newContactKey), to be
// written together.
export const contactsWrites = (contacts: Contact[]): Change[] => {
  const keys: Record<string, Sealed> = {};

  contacts.forEach((contact) => {
    const key = contactKeys.get(contact.id);

    if (key) {
      keys[contact.id] = key.sealed;
    }
  });

  return [setValue(ValueName.Contacts, contacts), setValue(ValueName.Keys, keys)];
};

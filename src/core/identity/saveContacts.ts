import type { Contact } from '../contacts/types.ts';
import { isSaving } from '../history/isSaving.ts';
import { data } from '../storage/data.ts';
import { contactsWrites } from './contactsWrites.ts';

// The write under way.
let writing: { contacts: Contact[]; done: Promise<void> } | null = null;

// Saves the contact list and our keys for them, together; resolves once they are saved. The same list asked for again
// meanwhile (the store never changes one in place) is written once. Temporary identities save nothing.
export const saveContacts = async (contacts: Contact[]) => {
  if (!isSaving()) {
    return;
  }

  if (writing?.contacts !== contacts) {
    writing = { contacts, done: data.write(contactsWrites(contacts)) };
  }

  const mine = writing;

  try {
    await mine.done;
  } finally {
    if (writing === mine) {
      writing = null;
    }
  }
};

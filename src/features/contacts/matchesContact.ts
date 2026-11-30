import type { Contact } from '../../store/contacts/types.ts';

// Letters without case or accents, so "e" finds "É" and "ё" is found by "е".
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

// Whether a contact fits what was typed in the contact list's search: part of our name for them, of the name they
// gave themselves, or of their phone number (digits, spaces and dashes ignored).
export const matchesContact = (contact: Contact, query: string) => {
  const text = plain(query.trim());

  if (!text) {
    return true;
  }

  const theirs = [contact.firstName, contact.lastName].filter(Boolean).join(' ');

  if ([contact.name, theirs].some(name => plain(name).includes(text))) {
    return true;
  }

  const digits = text.replace(/[\s()+-]/g, '');

  return /^\d+$/.test(digits) && Boolean(contact.phone?.includes(digits));
};

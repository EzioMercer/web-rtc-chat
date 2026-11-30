import type { Contact } from './types.ts';

// What a contact is called here: the name we gave them, else the one they gave themselves (first name, then last
// name), else '' until they send one (see contactName).
export const shownName = ({ name, firstName, lastName }: Pick<Contact, 'name' | 'firstName' | 'lastName'>) => (
  name || [firstName, lastName].filter(Boolean).join(' ')
);

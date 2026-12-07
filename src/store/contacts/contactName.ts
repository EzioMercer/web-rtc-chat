import type { Translate } from '../../core/i18n/types.ts';
import { shownName } from '../../core/contacts/shownName.ts';
import type { Contact } from '../../core/contacts/types.ts';

// A contact's name as shown: "New contact" while neither we nor they named them.
export const contactName = (contact: Pick<Contact, 'name' | 'firstName' | 'lastName'>, t: Translate) => (
  shownName(contact) || t('contacts.defaultName')
);

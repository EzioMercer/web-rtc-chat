import type { Contact } from '../../core/contacts/types.ts';
import type { Translate } from '../../core/i18n/types.ts';
import { MANUAL_KEY } from '../../core/webrtc/config.ts';
import { contactName } from '../../store/contacts/contactName.ts';

// Whose chat it is, by its key.
export const chatName = (contacts: Contact[], key: string, t: Translate) => {
  const contact = contacts.find(({ id }) => id === key);

  return key === MANUAL_KEY ? t('contacts.manual') : contact ? contactName(contact, t) : t('call.someone');
};

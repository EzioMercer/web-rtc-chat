import { useT } from '../../hooks/useT.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { contactName } from '../../store/contacts/contactName.ts';

// What the other side of conversation `key` is called here: the contact's name (see contactName; the manual
// connection has none).
export const usePeerName = (key: string) => {
  const t = useT();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === key));

  return contact ? contactName(contact, t) : t('quote.them');
};

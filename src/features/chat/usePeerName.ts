import { useT } from '../../hooks/useT.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// What the other side of conversation `key` is called here: the contact's name (the manual connection has none).
export const usePeerName = (key: string) => {
  const t = useT();
  const name = useAppSelector(state => state.contacts.list.find(contact => contact.id === key)?.name);

  return name ?? t('quote.them');
};

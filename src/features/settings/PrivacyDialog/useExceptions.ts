import type { Contact } from '../../../core/contacts/types.ts';
import { isExcepted } from '../../../core/privacy/isExcepted.ts';
import type { Permission } from '../../../core/privacy/types.ts';
import { everyoneMay } from '../../../store/privacy/everyoneMay.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';

// The choice for everyone about a permission, and the contacts who are an exception to it.
export const useExceptions = (permission: Permission): { everyone: boolean; excepted: Contact[] } => {
  const everyone = useAppSelector(state => everyoneMay(state, permission));
  const contacts = useAppSelector(state => state.contacts.list);

  return { everyone, excepted: contacts.filter(contact => isExcepted(contact, permission, everyone)) };
};

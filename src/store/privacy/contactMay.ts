import { isAllowed } from '../../core/privacy/isAllowed.ts';
import type { Permission } from '../../core/privacy/types.ts';
import type { RootState } from '../store.ts';
import { everyoneMay } from './everyoneMay.ts';

// Whether contact `id` may, as it is chosen now: by the choice for everyone, or as an exception to it. The manual
// connection isn't a contact, so it can't be an exception.
export const contactMay = (
  state: Pick<RootState, 'contacts' | 'profile' | 'settings'>,
  id: string,
  permission: Permission,
): boolean => {
  const everyone = everyoneMay(state, permission);
  const contact = state.contacts.list.find(c => c.id === id);

  return contact ? isAllowed(contact, permission, everyone) : everyone;
};

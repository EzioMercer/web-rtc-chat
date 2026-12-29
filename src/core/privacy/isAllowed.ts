import type { Contact } from '../contacts/types.ts';
import { isExcepted } from './isExcepted.ts';
import type { Permission } from './types.ts';

// Whether this contact may: as the choice for `everyone` says, unless they are an exception to it.
export const isAllowed = (
  contact: Pick<Contact, 'denied' | 'allowed'>,
  permission: Permission,
  everyone: boolean,
): boolean => isExcepted(contact, permission, everyone) !== everyone;

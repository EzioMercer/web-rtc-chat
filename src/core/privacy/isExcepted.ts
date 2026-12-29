import type { Contact } from '../contacts/types.ts';
import type { Permission } from './types.ts';

// Whether the choice for everyone doesn't count for this contact. `everyone`: that choice (all our contacts may, or
// nobody). Each choice has exceptions of its own, so changing it allows nobody something by accident.
export const isExcepted = (
  contact: Pick<Contact, 'denied' | 'allowed'>,
  permission: Permission,
  everyone: boolean,
): boolean => (everyone ? contact.denied : contact.allowed)?.includes(permission) ?? false;

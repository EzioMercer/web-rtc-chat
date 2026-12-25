import type { Contact } from '../contacts/types.ts';
import type { ProfilePart } from './types.ts';

// Whether the choice for everyone about a part doesn't count for this contact. `hidden`: that choice (nobody sees it,
// or all our contacts). Each choice has exceptions of its own, so changing it shows nobody a part by accident.
export const isExcepted = (
  contact: Pick<Contact, 'hiddenParts' | 'shownParts'>,
  part: ProfilePart,
  hidden: boolean,
): boolean => (hidden ? contact.shownParts : contact.hiddenParts)?.includes(part) ?? false;

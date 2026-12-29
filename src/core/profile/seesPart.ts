import type { Contact } from '../contacts/types.ts';
import { isAllowed } from '../privacy/isAllowed.ts';
import { isHidden } from './isHidden.ts';
import type { ProfilePart, ProfileState } from './types.ts';

// Whether this contact sees the part of our profile: as the choice for everyone says, unless they are an exception.
export const seesPart = (
  profile: Pick<ProfileState, 'hidden'>,
  contact: Pick<Contact, 'denied' | 'allowed'>,
  part: ProfilePart,
): boolean => isAllowed(contact, part, !isHidden(profile, part));

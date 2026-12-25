import type { Contact } from '../contacts/types.ts';
import { isExcepted } from './isExcepted.ts';
import { isHidden } from './isHidden.ts';
import type { ProfilePart, ProfileState } from './types.ts';

// Whether this contact sees the part of our profile: as the choice for everyone says, unless they are an exception.
export const seesPart = (
  profile: Pick<ProfileState, 'hidden'>,
  contact: Pick<Contact, 'hiddenParts' | 'shownParts'>,
  part: ProfilePart,
): boolean => {
  const hidden = isHidden(profile, part);

  return isExcepted(contact, part, hidden) ? hidden : !hidden;
};

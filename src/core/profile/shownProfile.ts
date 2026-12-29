import type { Contact } from '../contacts/types.ts';
import { Permission } from '../privacy/types.ts';
import { seesPart } from './seesPart.ts';
import type { ProfilePart, ProfileState, SharedProfile } from './types.ts';

// What a contact gets of our profile: a part they don't see as none, so their device removes it and can't tell it from
// one we never set.
export const shownProfile = (
  profile: ProfileState,
  contact: Pick<Contact, 'denied' | 'allowed'>,
): SharedProfile => {
  const shown = (part: ProfilePart, value: string) => (seesPart(profile, contact, part) ? value : '');

  return {
    picture: seesPart(profile, contact, Permission.Picture) ? profile.picture : null,
    firstName: shown(Permission.Name, profile.firstName),
    lastName: shown(Permission.Name, profile.lastName),
    mood: shown(Permission.Mood, profile.mood),
    phone: shown(Permission.Phone, profile.phone),
    about: shown(Permission.About, profile.about),
    birthday: shown(Permission.Birthday, profile.birthday),
  };
};

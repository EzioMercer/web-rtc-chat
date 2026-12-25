import type { Contact } from '../contacts/types.ts';
import { seesPart } from './seesPart.ts';
import { type ProfileState, type SharedProfile, ProfilePart } from './types.ts';

// What a contact gets of our profile: a part they don't see as none, so their device removes it and can't tell it from
// one we never set.
export const shownProfile = (
  profile: ProfileState,
  contact: Pick<Contact, 'hiddenParts' | 'shownParts'>,
): SharedProfile => {
  const shown = (part: ProfilePart, value: string) => (seesPart(profile, contact, part) ? value : '');

  return {
    picture: seesPart(profile, contact, ProfilePart.Picture) ? profile.picture : null,
    firstName: shown(ProfilePart.Name, profile.firstName),
    lastName: shown(ProfilePart.Name, profile.lastName),
    mood: shown(ProfilePart.Mood, profile.mood),
    phone: shown(ProfilePart.Phone, profile.phone),
    about: shown(ProfilePart.About, profile.about),
    birthday: shown(ProfilePart.Birthday, profile.birthday),
  };
};

import { isHidden } from './isHidden.ts';
import { type ProfileState, type SharedProfile, ProfilePart } from './types.ts';

// What our contacts get of our profile: a part nobody sees as none, so their devices remove it and can't tell it from
// one we never set.
export const shownProfile = (profile: ProfileState): SharedProfile => {
  const shown = (part: ProfilePart, value: string) => (isHidden(profile, part) ? '' : value);

  return {
    picture: isHidden(profile, ProfilePart.Picture) ? null : profile.picture,
    firstName: shown(ProfilePart.Name, profile.firstName),
    lastName: shown(ProfilePart.Name, profile.lastName),
    mood: shown(ProfilePart.Mood, profile.mood),
    phone: shown(ProfilePart.Phone, profile.phone),
    about: shown(ProfilePart.About, profile.about),
    birthday: shown(ProfilePart.Birthday, profile.birthday),
  };
};

import { isAbout } from './isAbout.ts';
import { isBirthday } from './isBirthday.ts';
import { isMood } from './isMood.ts';
import { isName } from './isName.ts';
import { isPhone } from './isPhone.ts';
import { isPicture } from './isPicture.ts';
import { type ProfileState, ProfilePart } from './types.ts';

const PARTS = new Set<unknown>(Object.values(ProfilePart).filter(value => typeof value === 'number'));

// Our profile as saved or put in a backup: each part checked, anything missing or wrong as none (nothing hidden).
export const parseProfile = (saved: unknown): ProfileState => {
  const value: Partial<Record<keyof ProfileState, unknown>> = typeof saved === 'object' && saved !== null ? saved : {};
  const hidden = Array.isArray(value.hidden) ? value.hidden : [];

  return {
    picture: isPicture(value.picture) ? value.picture : null,
    firstName: isName(value.firstName) ? value.firstName : '',
    lastName: isName(value.lastName) ? value.lastName : '',
    mood: isMood(value.mood) ? value.mood : '',
    phone: isPhone(value.phone) ? value.phone : '',
    about: isAbout(value.about) ? value.about : '',
    birthday: isBirthday(value.birthday) ? value.birthday : '',
    hidden: [...new Set(hidden.filter((part): part is ProfilePart => PARTS.has(part)))].sort((a, b) => a - b),
    hideAll: value.hideAll === true,
  };
};

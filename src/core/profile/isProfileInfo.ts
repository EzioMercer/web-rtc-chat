import { isAbout } from './isAbout.ts';
import { isBirthday } from './isBirthday.ts';
import { isEmoji } from '../emoji/isEmoji.ts';
import { isName } from './isName.ts';
import { isPhone } from './isPhone.ts';
import type { ProfileInfo } from './types.ts';

// A name, mood, phone, description and birthday as a contact may send them: all checked, an empty mood, phone or
// birthday allowed.
export const isProfileInfo = (info: unknown): info is ProfileInfo => {
  const value = info as Partial<ProfileInfo> | null;

  return typeof value === 'object' && value !== null
    && isName(value.firstName) && isName(value.lastName)
    && (value.mood === '' || isEmoji(value.mood))
    && (value.phone === '' || isPhone(value.phone)) && isAbout(value.about)
    && (value.birthday === '' || isBirthday(value.birthday));
};

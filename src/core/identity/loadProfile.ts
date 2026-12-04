import { isAbout } from '../profile/isAbout.ts';
import { isBirthday } from '../profile/isBirthday.ts';
import { isMood } from '../profile/isMood.ts';
import { isName } from '../profile/isName.ts';
import { isPhone } from '../profile/isPhone.ts';
import { isPicture } from '../profile/isPicture.ts';
import { EMPTY_PROFILE } from '../../store/profile/profileSlice.ts';
import type { ProfileState } from '../../store/profile/types.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';

// What our contacts see of us, once the identity is unlocked. Anything missing or unreadable means none.
export const loadProfile = async (): Promise<ProfileState> => {
  try {
    const saved = await readValue<Partial<ProfileState>>(ValueName.Profile);

    if (!saved) {
      return EMPTY_PROFILE;
    }

    return {
      picture: isPicture(saved.picture) ? saved.picture : null,
      firstName: isName(saved.firstName) ? saved.firstName : '',
      lastName: isName(saved.lastName) ? saved.lastName : '',
      mood: isMood(saved.mood) ? saved.mood : '',
      phone: isPhone(saved.phone) ? saved.phone : '',
      about: isAbout(saved.about) ? saved.about : '',
      birthday: isBirthday(saved.birthday) ? saved.birthday : '',
    };
  } catch {
    return EMPTY_PROFILE;
  }
};

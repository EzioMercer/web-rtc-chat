import { EMPTY_PROFILE } from '../profile/config.ts';
import { parseProfile } from '../profile/parseProfile.ts';
import type { ProfileState } from '../profile/types.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';

// What our contacts see of us, once the identity is unlocked. Anything missing or unreadable means none.
export const loadProfile = async (): Promise<ProfileState> => {
  try {
    return parseProfile(await readValue<unknown>(ValueName.Profile));
  } catch {
    return EMPTY_PROFILE;
  }
};

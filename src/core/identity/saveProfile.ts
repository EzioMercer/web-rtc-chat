import type { ProfileState } from '../../store/profile/types.ts';
import { isSaving } from '../history/isSaving.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { setValue } from '../storage/setValue.ts';

// Saves what our contacts see of us, like the contacts. Temporary identities save nothing.
export const saveProfile = async (profile: ProfileState) => {
  if (isSaving()) {
    await data.write([setValue(ValueName.Profile, profile)]);
  }
};

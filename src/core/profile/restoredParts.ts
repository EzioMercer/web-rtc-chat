import { Permission } from '../privacy/types.ts';
import { PROFILE_PARTS } from './config.ts';
import { profileInfo } from './profileInfo.ts';
import type { ProfilePart, ProfileState } from './types.ts';

// Which parts of our profile a restore takes from the backup: its picture, and its name, mood, phone, description and
// birthday together (they are sent together, see ProfileSignal), only if we have none: what was chosen on this device
// stays.
export const restoredParts = (ours: ProfileState, backup: ProfileState): Set<ProfilePart> => {
  const picture = Boolean(backup.picture) && !ours.picture;
  const info = Object.values(profileInfo(backup)).some(Boolean) && !Object.values(profileInfo(ours)).some(Boolean);

  return new Set(PROFILE_PARTS.filter(part => (part === Permission.Picture ? picture : info)));
};

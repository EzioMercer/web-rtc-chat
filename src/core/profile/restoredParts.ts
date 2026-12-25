import { profileInfo } from './profileInfo.ts';
import { type ProfileState, ProfilePart } from './types.ts';

// The parts sent together with the name (see ProfileSignal).
const INFO_PARTS = [ProfilePart.Name, ProfilePart.Mood, ProfilePart.Phone, ProfilePart.About, ProfilePart.Birthday];

// Which parts of our profile a restore takes from the backup: its picture, and its name, mood, phone, description and
// birthday together, only if we have none: what was chosen on this device stays.
export const restoredParts = (ours: ProfileState, backup: ProfileState): Set<ProfilePart> => {
  const picture = Boolean(backup.picture) && !ours.picture;
  const info = Object.values(profileInfo(backup)).some(Boolean) && !Object.values(profileInfo(ours)).some(Boolean);

  return new Set([...(picture ? [ProfilePart.Picture] : []), ...(info ? INFO_PARTS : [])]);
};

import { type ProfileState, ProfilePart } from '../../core/profile/types.ts';
import { profileInfo } from './profileInfo.ts';

// The parts sent together with the name (see ProfileSignal).
const INFO_PARTS = [ProfilePart.Name, ProfilePart.Mood, ProfilePart.Phone, ProfilePart.About, ProfilePart.Birthday];

// Our profile after a restore. The backup's picture, and its name, mood, phone, description and birthday, come back
// only if we have none: what was chosen on this device stays. What comes back keeps being hidden as it was in the
// backup, and the backup's Hide all comes with it, so nothing hidden there is shown by a restore.
export const restoredProfile = (ours: ProfileState, backup: ProfileState): ProfileState => {
  const picture = Boolean(backup.picture) && !ours.picture;
  const info = Object.values(profileInfo(backup)).some(Boolean) && !Object.values(profileInfo(ours)).some(Boolean);

  if (!picture && !info) {
    return ours;
  }

  const taken = new Set([...(picture ? [ProfilePart.Picture] : []), ...(info ? INFO_PARTS : [])]);

  return {
    ...ours,
    ...(picture ? { picture: backup.picture } : {}),
    ...(info ? profileInfo(backup) : {}),
    hidden: [...ours.hidden.filter(part => !taken.has(part)), ...backup.hidden.filter(part => taken.has(part))]
      .sort((a, b) => a - b),
    hideAll: ours.hideAll || backup.hideAll,
  };
};

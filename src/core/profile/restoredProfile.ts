import { profileInfo } from './profileInfo.ts';
import { restoredParts } from './restoredParts.ts';
import { type ProfileState, ProfilePart } from './types.ts';

// Our profile after a restore, with the parts it brings back (see restoredParts). They keep being hidden as they were
// in the backup, so nothing hidden there is shown by a restore.
export const restoredProfile = (ours: ProfileState, backup: ProfileState): ProfileState => {
  const taken = restoredParts(ours, backup);

  if (!taken.size) {
    return ours;
  }

  return {
    ...ours,
    ...(taken.has(ProfilePart.Picture) ? { picture: backup.picture } : {}),
    ...(taken.has(ProfilePart.Name) ? profileInfo(backup) : {}),
    hidden: [...ours.hidden.filter(part => !taken.has(part)), ...backup.hidden.filter(part => taken.has(part))]
      .sort((a, b) => a - b),
  };
};

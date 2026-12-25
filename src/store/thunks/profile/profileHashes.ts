import { infoHash } from '../../../core/profile/infoHash.ts';
import { profileHash } from '../../../core/profile/profileHash.ts';
import type { SharedProfile } from '../../../core/profile/types.ts';
import { profileInfo } from '../../../core/profile/profileInfo.ts';

// The hashes of a profile's two parts as sent (see shownProfile), as a ProfileSignal carries them.
export const profileHashes = async (profile: SharedProfile) => ({
  pictureHash: await profileHash(profile.picture),
  infoHash: await infoHash(profileInfo(profile)),
});

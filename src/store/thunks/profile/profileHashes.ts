import { infoHash } from '../../../core/profile/infoHash.ts';
import { profileHash } from '../../../core/profile/profileHash.ts';
import type { ProfileState } from '../../../core/profile/types.ts';
import { profileInfo } from '../../profile/profileInfo.ts';

// The hashes of our profile's two parts, as a ProfileSignal carries them.
export const profileHashes = async (profile: ProfileState) => ({
  pictureHash: await profileHash(profile.picture),
  infoHash: await infoHash(profileInfo(profile)),
});

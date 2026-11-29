import { profileHash } from './profileHash.ts';
import type { ProfileInfo } from './types.ts';

// The fingerprint of our mood, phone, description and birthday together. Empty when we have none of them.
export const infoHash = ({ mood, phone, about, birthday }: ProfileInfo) => (
  profileHash(mood || phone || about || birthday ? JSON.stringify([mood, phone, about, birthday]) : '')
);

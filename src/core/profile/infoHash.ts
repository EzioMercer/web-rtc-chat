import { profileHash } from './profileHash.ts';
import type { ProfileInfo } from './types.ts';

// The fingerprint of our name, mood, phone, description and birthday together. Empty when we have none of them.
export const infoHash = ({ firstName, lastName, mood, phone, about, birthday }: ProfileInfo) => {
  const parts = [firstName, lastName, mood, phone, about, birthday];

  return profileHash(parts.some(Boolean) ? JSON.stringify(parts) : '');
};

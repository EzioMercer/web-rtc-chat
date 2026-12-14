import type { ProfilePart, ProfileState } from './types.ts';

// The part is hidden from our contacts: by itself, or with Hide all.
export const isHidden = ({ hidden, hideAll }: Pick<ProfileState, 'hidden' | 'hideAll'>, part: ProfilePart) => (
  hideAll || hidden.includes(part)
);

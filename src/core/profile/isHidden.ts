import type { ProfilePart, ProfileState } from './types.ts';

// Nobody sees the part: our contacts get it as none.
export const isHidden = ({ hidden }: Pick<ProfileState, 'hidden'>, part: ProfilePart) => hidden.includes(part);

import type { ProfilePart, ProfileState } from './types.ts';

// The choice for everyone: nobody sees the part, but for the contacts it is shown to (see seesPart).
export const isHidden = ({ hidden }: Pick<ProfileState, 'hidden'>, part: ProfilePart) => hidden.includes(part);

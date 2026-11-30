import type { ProfileInfo } from '../../core/profile/types.ts';
import type { ProfileState } from './types.ts';

// The parts of a profile sent together: all but the picture.
export const profileInfo = ({ firstName, lastName, mood, phone, about, birthday }: ProfileState): ProfileInfo => (
  { firstName, lastName, mood, phone, about, birthday }
);

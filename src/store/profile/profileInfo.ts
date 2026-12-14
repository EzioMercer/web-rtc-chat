import type { ProfileInfo, SharedProfile } from '../../core/profile/types.ts';

// The parts of a profile sent together: all but the picture.
export const profileInfo = ({ firstName, lastName, mood, phone, about, birthday }: SharedProfile): ProfileInfo => (
  { firstName, lastName, mood, phone, about, birthday }
);

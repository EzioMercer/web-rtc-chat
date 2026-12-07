import type { ProfileState } from '../../core/profile/types.ts';

// What we call ourselves, for our own picture's letter: first name, then last name; '' when we gave neither.
export const ourName = ({ firstName, lastName }: Pick<ProfileState, 'firstName' | 'lastName'>) => (
  [firstName, lastName].filter(Boolean).join(' ')
);

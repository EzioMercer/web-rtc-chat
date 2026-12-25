import { ProfilePart } from './types.ts';

const PARTS = new Set<unknown>(Object.values(ProfilePart).filter(value => typeof value === 'number'));

// Whether a saved value is a part of a profile this version knows.
export const isProfilePart = (value: unknown): value is ProfilePart => PARTS.has(value);

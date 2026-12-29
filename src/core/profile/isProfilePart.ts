import { PROFILE_PARTS } from './config.ts';
import type { ProfilePart } from './types.ts';

const PARTS = new Set<unknown>(PROFILE_PARTS);

// Whether a saved value is a part of a profile this version knows.
export const isProfilePart = (value: unknown): value is ProfilePart => PARTS.has(value);

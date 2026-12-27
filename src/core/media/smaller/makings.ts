import type { Making } from './types.ts';

// The smaller copies made or being made (see smallerOf), each by the chosen file it is of: it goes with it.
export const makings = new WeakMap<File, Making>();

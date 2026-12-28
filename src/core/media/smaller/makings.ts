import type { Making } from './types.ts';

// Photos' smaller copies made or being made (see smallerPhoto), each by the chosen file it is of: it goes with it.
export const makings = new WeakMap<File, Making>();

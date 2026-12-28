import type { Preview } from './types.ts';

// What will become of each chosen file (see previewSmaller): it goes with it.
export const previews = new WeakMap<File, Promise<Preview>>();

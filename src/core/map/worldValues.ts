import { WORLD_BYTES } from './config.ts';
import type { WorldProgress } from './WorldProgress.ts';

// The words' values for how far the world's levels came: "12.3 MB of about 32 MB". What is saved can pass the
// estimate a little; it never says more than the total.
export const worldValues = ({ bytes }: WorldProgress) => ({
  done: { bytes: Math.min(bytes, WORLD_BYTES) },
  total: { bytes: WORLD_BYTES },
});

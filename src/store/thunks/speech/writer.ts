import { tuneWorkers } from '../../../core/speech/tuneWorkers.ts';
import type { Power } from '../../../core/speech/types.ts';

// The writing out by itself (see writeOut), as it goes. One per page.
export const writer = {
  // It goes on now; `again`: something changed meanwhile, so it looks for more once it is through.
  running: false,
  again: false,
  // The battery, where the browser tells (see watchPower).
  power: null as Power | null,
  // How many sounds at once: measured anew when their limit changes.
  limit: 0,
  tuner: tuneWorkers(1),
};

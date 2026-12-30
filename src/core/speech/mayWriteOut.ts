import { LOW_BATTERY } from './config.ts';
import type { Power } from './types.ts';

// Whether there is power to write out by itself: always where the browser doesn't say (`power` null).
export const mayWriteOut = (power: Power | null, onlyCharging: boolean): boolean => (
  !power || power.charging || (!onlyCharging && power.level >= LOW_BATTERY)
);

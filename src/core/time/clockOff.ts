import { clockState } from './clockState.ts';

// How far the device clock is from the world's time (ms, positive when it is behind), or null when no check has
// told yet on this device.
export const clockOff = (): number | null => (clockState.everChecked ? clockState.offset : null);

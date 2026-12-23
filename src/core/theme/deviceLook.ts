import { CONTRAST_QUERY, DARK_QUERY, STILL_QUERY } from './config.ts';
import type { DeviceLook } from './types.ts';

// How the device is set now.
export const deviceLook = (): DeviceLook => ({
  dark: window.matchMedia(DARK_QUERY).matches,
  contrast: window.matchMedia(CONTRAST_QUERY).matches,
  still: window.matchMedia(STILL_QUERY).matches,
});

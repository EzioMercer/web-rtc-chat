import type { DeviceFacts } from './types.ts';

// What the browser says of this device (see workerLimit). Safari says only 4 or 8 cores, whatever it has, and only
// Chromium says the memory. A phone or tablet: a finger is all there is to point with.
export const deviceFacts = (): DeviceFacts => ({
  cores: navigator.hardwareConcurrency || 2,
  phone: !matchMedia('(any-pointer: fine)').matches,
  memory: (navigator as { deviceMemory?: number }).deviceMemory,
});

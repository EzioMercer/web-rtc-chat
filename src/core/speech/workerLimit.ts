import { COMPUTER_WORKERS, LITTLE_MEMORY, MANY_CORES, PHONE_WORKERS } from './config.ts';
import type { DeviceFacts } from './types.ts';

// How many sounds this device may write out at once: each needs a worker with a model of its own, over 100 MB, and a
// phone closes a page that takes too much. Whether that many are really faster is measured (see tuneWorkers).
export const workerLimit = ({ cores, phone, memory }: DeviceFacts): number => {
  if (memory !== undefined && memory <= LITTLE_MEMORY) {
    return 1;
  }

  const most = phone ? PHONE_WORKERS : COMPUTER_WORKERS;

  return Math.max(1, Math.min(most, cores >= MANY_CORES ? most : Math.floor(cores / 2)));
};

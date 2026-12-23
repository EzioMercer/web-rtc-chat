import { MAX_BATCH_BYTES } from './config.ts';
import type { KeptSignal } from './types.ts';

// These changes in batches of at most MAX_BATCH_BYTES each, in order. One longer than that is a batch of its own.
export const splitBatches = (signals: KeptSignal[]): KeptSignal[][] => {
  const encoder = new TextEncoder();
  const batches: KeptSignal[][] = [];
  let room = 0;

  signals.forEach((signal) => {
    const bytes = encoder.encode(JSON.stringify(signal)).length;

    if (!batches.length || bytes > room) {
      batches.push([]);
      room = MAX_BATCH_BYTES;
    }

    batches[batches.length - 1].push(signal);
    room -= bytes;
  });

  return batches;
};

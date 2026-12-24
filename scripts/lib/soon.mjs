import { pause } from './pause.mjs';

// How often a condition is looked at.
const LOOK_MS = 50;

// Whether `test` comes true within `ms`.
export const soon = async (test, ms = 15000) => {
  for (const end = performance.now() + ms; performance.now() < end; await pause(LOOK_MS)) {
    if (await test()) {
      return true;
    }
  }

  return false;
};

import { WARM_UP_WAIT_MS } from './config.ts';

// Runs something that nobody waits for once the page has nothing else to do. Safari can't say when that is: a while
// later, there.
export const whenIdle = (run: () => void) => {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: WARM_UP_WAIT_MS });
  } else {
    globalThis.setTimeout(run, WARM_UP_WAIT_MS);
  }
};

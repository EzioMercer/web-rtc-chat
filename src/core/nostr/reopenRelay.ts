import { RELAY_OPEN_MS } from './config.ts';
import { pool } from './pool.ts';
import { subscribeTo } from './subscribeTo.ts';

// When each relay was last given a fresh connection here (performance.now()).
const opened = new Map<string, number>();

// Gives up the connection to a relay (dead, or one the pool still tries to get back by itself: it would go on beside
// ours) and listens on a fresh one. One still being opened doesn't start over.
export const reopenRelay = (url: string) => {
  if (performance.now() - (opened.get(url) ?? -Infinity) < RELAY_OPEN_MS) {
    return;
  }

  opened.set(url, performance.now());
  pool.close([url]);
  subscribeTo(url);
};

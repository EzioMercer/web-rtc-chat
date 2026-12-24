import { RELAY_OPEN_MS } from './config.ts';
import { listening } from './listening.ts';
import { pool } from './pool.ts';
import { relayOpenings } from './relayOpenings.ts';
import { subscribeTo } from './subscribeTo.ts';

// Gives up the connection to a relay (dead, or one the pool still tries to get back by itself: it would go on beside
// ours) and listens on a fresh one. One still being opened doesn't start over: the pool, told to close it then, forgets
// the fresh one as the old one's time to open runs out, and opens yet another at each check from then on.
export const reopenRelay = (url: string) => {
  if (performance.now() - (relayOpenings.get(url) ?? -Infinity) < RELAY_OPEN_MS) {
    if (!listening.subs.has(url)) {
      subscribeTo(url);
    }

    return;
  }

  relayOpenings.set(url, performance.now());
  pool.close([url]);
  subscribeTo(url);
};

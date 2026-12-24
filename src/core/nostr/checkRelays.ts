import { RELAYS } from './config.ts';
import { listening } from './listening.ts';
import { pool } from './pool.ts';
import { reopenRelay } from './reopenRelay.ts';
import { subscribeTo } from './subscribeTo.ts';

// Listens again on each relay that dropped, never connected (the pool only retries ones that were connected once) or
// closed our subscription. The others are left as they are.
export const checkRelays = () => {
  const status = pool.listConnectionStatus();

  RELAYS.forEach((url) => {
    if (!status.get(url)) {
      reopenRelay(url);
    } else if (!listening.subs.has(url)) {
      subscribeTo(url);
    }
  });
};

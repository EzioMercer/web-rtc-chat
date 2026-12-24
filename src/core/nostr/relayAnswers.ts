import { RELAY_TEST_MS } from './config.ts';
import { pool } from './pool.ts';

// No event has this id: asked for it, a relay says at once that there is nothing (as the pool's own pings do).
const NO_EVENT = 'a'.repeat(64);

// Whether the open connection to relay `url` still works: it answers a small question within RELAY_TEST_MS. After the
// device slept or its network changed, a connection can look open for a minute and be dead.
export const relayAnswers = async (url: string): Promise<boolean> => {
  if (!pool.listConnectionStatus().get(url)) {
    return false;
  }

  const relay = await pool.ensureRelay(url);

  return new Promise((resolve) => {
    let asked = true;

    const done = (answered: boolean) => {
      // Closing the question calls `onclose` once more.
      if (!asked) {
        return;
      }

      asked = false;
      window.clearTimeout(timer);
      sub.close();
      resolve(answered);
    };

    const timer = window.setTimeout(() => done(false), RELAY_TEST_MS);

    const sub = relay.subscribe([{ ids: [NO_EVENT], limit: 1 }], {
      // The pool's own name for a ping: it doesn't count as using the connection.
      label: '<forced-ping>',
      oneose: () => done(true),
      // Refused, which is an answer too, or the connection closed.
      onclose: () => done(relay.connected),
      // Its own limit would look like an answer.
      eoseTimeout: RELAY_TEST_MS * 2,
    });
  });
};

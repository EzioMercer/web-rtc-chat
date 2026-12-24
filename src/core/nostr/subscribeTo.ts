import type { SubCloser } from 'nostr-tools/pool';
import { MAX_SKEW_S, SIGNAL_KIND } from './config.ts';
import { listening } from './listening.ts';
import { pool } from './pool.ts';
import { receiveEvent } from './receiveEvent.ts';
import { now } from '../time/now.ts';

// Listens on our mailboxes on one relay, connecting to it if needed. The subscription it had there is closed once the
// new one answered (or failed), so nothing is missed in between.
export const subscribeTo = (url: string) => {
  const old = listening.subs.get(url);

  if (!listening.mailboxes.size) {
    listening.subs.delete(url);
    void old?.close();

    return;
  }

  const sub: SubCloser = pool.subscribeMany(
    [url],
    { 'kinds': [SIGNAL_KIND], '#p': [...listening.mailboxes.keys()], 'since': Math.floor(now() / 1000) - MAX_SKEW_S },
    {
      onevent: receiveEvent,
      // The pool calls this also when the subscription failed.
      oneose: () => void old?.close(),
      // The relay couldn't be reached or closed it: the next check tries again.
      onclose: () => {
        if (listening.subs.get(url) === sub) {
          listening.subs.delete(url);
        }
      },
    },
  );

  listening.subs.set(url, sub);
};

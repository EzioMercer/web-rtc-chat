import { sendBatches } from './sendBatches.ts';
import { sessions } from './state.ts';
import type { KeptSignal } from './types.ts';

// Sends a change of the chat over `key`'s connection, until they confirm it (see BatchSignal). Everything sent in one
// go (sendPending, several messages deleted or forwarded) joins one batch: it leaves as soon as the running code is
// done, so a single message waits for nothing. Returns whether the connection is open to take it; if it isn't, or it
// closes first, whoever keeps the change sends it when one opens (see sendPending).
export const sendKept = (key: string, signal: KeptSignal): boolean => {
  const session = sessions.get(key);

  if (session?.channel?.readyState !== 'open') {
    return false;
  }

  if (!session.outbox.length) {
    queueMicrotask(() => sendBatches(session));
  }

  session.outbox.push(signal);

  return true;
};

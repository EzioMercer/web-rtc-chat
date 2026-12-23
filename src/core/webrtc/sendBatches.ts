import { splitBatches } from './splitBatches.ts';
import { ControlType, type Session } from './types.ts';

// Sends what waits in the connection's outbox (see sendKept), and remembers what each batch carried until they confirm
// it. If the connection isn't open any more, it is left out: it goes with the next one.
export const sendBatches = (session: Session) => {
  const signals = session.outbox;

  session.outbox = [];

  if (session.channel?.readyState !== 'open') {
    return;
  }

  for (const items of splitBatches(signals)) {
    session.lastBatch += 1;
    session.unconfirmed.set(session.lastBatch, items);
    session.channel.send(JSON.stringify({ t: ControlType.Batch, n: session.lastBatch, items }));
  }
};

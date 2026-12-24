import { RETRY_AWAY, RETRY_PAUSES_MS, RETRY_UNSENT_MS } from './config.ts';

export type Tries = {
  // How many times in a row we tried to connect without success, and when the last try started (performance.now()).
  count: number;
  at: number;
  // The last one reached a relay, so they had a chance to answer.
  sent: boolean;
};

// How long after the start of the last try to connect to a contact the next one comes: soon when no relay took it, else
// longer each time up to a few minutes, and longer still for someone who has been away (`away`: ms since we were last
// connected) for days, unless their chat is open.
export const retryPause = ({ count, sent }: Tries, away: number, open: boolean): number => {
  if (!sent) {
    return RETRY_UNSENT_MS;
  }

  const pause = RETRY_PAUSES_MS[Math.min(count, RETRY_PAUSES_MS.length) - 1] ?? 0;

  return open ? pause : Math.max(pause, ...RETRY_AWAY.filter(step => away >= step.away).map(step => step.pause));
};

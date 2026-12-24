import { RELAYS } from './config.ts';
import { relayAnswers } from './relayAnswers.ts';
import { reopenRelay } from './reopenRelay.ts';

let running: Promise<void> | null = null;

const renew = async (url: string) => {
  if (!await relayAnswers(url).catch(() => false)) {
    reopenRelay(url);
  }
};

// Tests the connection to every relay (see relayAnswers) and opens a fresh one in place of each that is dead: until
// then nothing reaches us there, and nothing we send goes out. Those that work are left as they are. Resolves once
// each was tested; one runs at a time.
export const renewRelays = (): Promise<void> => {
  running ??= Promise.all(RELAYS.map(renew)).then(() => undefined).finally(() => {
    running = null;
  });

  return running;
};

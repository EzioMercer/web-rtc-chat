import { RELAYS } from './config.ts';
import { listening } from './listening.ts';
import { pool } from './pool.ts';
import { subscribeTo } from './subscribeTo.ts';

// Stops listening and closes every relay connection, until `listen` is called again.
export const stopListening = () => {
  listening.mailboxes = new Map();
  RELAYS.forEach(subscribeTo);
  pool.close(RELAYS);
};

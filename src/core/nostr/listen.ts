import { checkRelays } from './checkRelays.ts';
import { RELAY_CHECK_MS, RELAYS } from './config.ts';
import { listening, type MailboxHandler } from './listening.ts';
import { subscribeTo } from './subscribeTo.ts';

// Listens on exactly these mailboxes (public key -> secret key) and passes decrypted signals to `handler`.
export const listen = (mailboxes: Map<string, Uint8Array>, handler: MailboxHandler) => {
  const same = mailboxes.size === listening.mailboxes.size
    && [...mailboxes.keys()].every(pk => listening.mailboxes.has(pk));

  listening.mailboxes = mailboxes;
  listening.handler = handler;

  if (!listening.timer) {
    listening.timer = window.setInterval(checkRelays, RELAY_CHECK_MS);
  }

  if (!same) {
    RELAYS.forEach(subscribeTo);
  }
};

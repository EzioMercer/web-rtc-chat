import { encrypt, getConversationKey } from 'nostr-tools/nip44';
import { type Event, finalizeEvent, generateSecretKey } from 'nostr-tools/pure';
import { RELAYS, SIGNAL_KIND } from './config.ts';
import { pool } from './pool.ts';
import { renewRelays } from './renewRelays.ts';
import { AppError } from '../i18n/AppError.ts';
import { now } from '../time/now.ts';

// Offers `event` to every relay. Resolves with how many took it, once each answered or failed.
const publish = async (event: Event): Promise<number> => {
  const results = await Promise.allSettled(pool.publish(RELAYS, event));

  return results.filter(result => result.status === 'fulfilled').length;
};

// Sends `plaintext` to a mailbox, encrypted (NIP-44) from a throwaway key that is used once and forgotten.
// Resolves with how many relays accepted it (at least one), once at least one did and the others answered or failed.
// If none did, their connections may be dead without us knowing (the network changed): those are opened again and it is
// sent once more.
export const publishToMailbox = async (mailbox: string, plaintext: string): Promise<number> => {
  const throwaway = generateSecretKey();
  const content = encrypt(plaintext, getConversationKey(throwaway, mailbox));
  const event = finalizeEvent({
    kind: SIGNAL_KIND,
    created_at: Math.floor(now() / 1000),
    tags: [['p', mailbox]],
    content,
  }, throwaway);

  throwaway.fill(0);

  let accepted = await publish(event);

  if (!accepted) {
    await renewRelays();
    accepted = await publish(event);
  }

  if (!accepted) {
    throw new AppError('errors.noRelay');
  }

  return accepted;
};

import { decrypt, getConversationKey } from 'nostr-tools/nip44';
import type { Event } from 'nostr-tools/pure';
import { MAX_CONTENT_CHARS, SEEN_EVENTS } from './config.ts';
import { listening } from './listening.ts';

// An event from a relay: opened with its mailbox's key and handed on, once.
export const receiveEvent = (event: Event) => {
  // The same event arrives once from every relay.
  if (listening.seen.has(event.id) || event.content.length > MAX_CONTENT_CHARS) {
    return;
  }

  listening.seen.add(event.id);

  if (listening.seen.size > SEEN_EVENTS) {
    listening.seen = new Set([...listening.seen].slice(-SEEN_EVENTS / 2));
  }

  const mailbox = event.tags.find(tag => tag[0] === 'p')?.[1];
  const sk = mailbox ? listening.mailboxes.get(mailbox) : undefined;

  if (!mailbox || !sk) {
    return;
  }

  let plaintext: string;

  try {
    plaintext = decrypt(event.content, getConversationKey(sk, event.pubkey));
  } catch {
    // Not for us, or damaged.
    return;
  }

  listening.handler?.(mailbox, plaintext);
};

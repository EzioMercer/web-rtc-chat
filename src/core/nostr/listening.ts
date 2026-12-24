import type { SubCloser } from 'nostr-tools/pool';

export type MailboxHandler = (mailbox: string, plaintext: string) => void;

// What we listen on, and the subscription on each relay (by its address) that does it. One is missing here while its
// relay has none that works: it closed it, or couldn't be reached (see checkRelays).
export const listening = {
  mailboxes: new Map<string, Uint8Array>(),
  handler: null as MailboxHandler | null,
  subs: new Map<string, SubCloser>(),
  // Ids of events already handled.
  seen: new Set<string>(),
  // The timer that looks after the connections (see listen).
  timer: 0,
};

import { normalizeURL } from 'nostr-tools/utils';

// Public Nostr relays, the same for everyone so peers always meet on the same ones (like the STUN server).
const DEFAULT_RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://nostr.mom',
];

// Written the way the relay pool writes them (e.g. with a trailing slash), so its status map can be read.
export const RELAYS = (import.meta.env.VITE_RELAYS ? import.meta.env.VITE_RELAYS.split(',') : DEFAULT_RELAYS)
  .map(url => normalizeURL(url.trim()));

// An ephemeral event kind (20000–29999): relays pass these on to listeners and aren't meant to store them. Many still
// keep them for a few minutes (strfry, the most common relay program, for 5), so a note can also reach someone who
// opens the app shortly after it was sent.
export const SIGNAL_KIND = 20784;

// Signals older or newer than this (in seconds) are rejected, so recorded ones can't be replayed later.
export const MAX_SKEW_S = 300;

// This long before and after midnight (UTC) we listen on both days' mailboxes: MAX_SKEW_S, and some more as the day is
// looked at once a minute, in a hidden tab sometimes a little later.
export const DAY_MARGIN_MS = (MAX_SKEW_S + 120) * 1000;

// Check relay connections this often and reconnect the ones that dropped.
export const RELAY_CHECK_MS = 30_000;

// A relay connection that doesn't answer a small question within this long is dead (see relayAnswers). Relays answer
// within half a second, on a slow mobile network a second.
export const RELAY_TEST_MS = 1500;

// Opening a relay connection may take this long (the pool gives up then).
export const RELAY_OPEN_MS = 3000;

// Biggest content of an event we accept; real signals are a few KB.
export const MAX_CONTENT_CHARS = 100_000;

// About this many events' ids are remembered, as each event comes once from every relay.
export const SEEN_EVENTS = 2000;

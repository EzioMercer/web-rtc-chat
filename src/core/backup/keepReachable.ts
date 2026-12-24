import type { Contact } from '../contacts/types.ts';

// How many mailbox secrets a contact keeps (as while they are swapped, see startRotation).
const MAX_SECRETS = 3;

// A contact restored over the same one on this device. Each connection swaps the secret mailbox we reach each other
// at, so of the two only the one that connected last knows where they are: its way is used, and we listen on both. With
// the backup's alone, made before the last connection, neither side would ever find the other. Not the same keys (added
// again with a new invite since): nothing of one works with the other.
export const keepReachable = (here: Contact, restored: Contact): Contact => {
  if (here.myKey !== restored.myKey || here.identity !== restored.identity) {
    return restored;
  }

  const [last, before] = (here.lastConnected ?? 0) >= (restored.lastConnected ?? 0)
    ? [here, restored]
    : [restored, here];

  return {
    ...restored,
    secrets: [...new Set([...last.secrets, ...before.secrets])].slice(0, MAX_SECRETS),
    sendSecret: last.sendSecret,
    lastConnected: last.lastConnected,
  };
};

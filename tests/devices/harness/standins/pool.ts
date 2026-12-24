import type { Network } from '../createNetwork.ts';

declare const testPool: ReturnType<Network['poolFor']>;

// In place of nostr-tools' pool: the test network's relays (see createNetwork).
export const SimplePool = testPool;

import { SimplePool } from 'nostr-tools/pool';
import { relayOpenings } from './relayOpenings.ts';

const opening = new Set<string>();

// Notes when a relay's connection begins to open, whoever asked for it (see reopenRelay).
class RelayPool extends SimplePool {
  override async ensureRelay(url: string, params?: Parameters<SimplePool['ensureRelay']>[1]) {
    if (!opening.has(url) && !this.listConnectionStatus().get(url)) {
      opening.add(url);
      relayOpenings.set(url, performance.now());
    }

    try {
      return await super.ensureRelay(url, params);
    } finally {
      opening.delete(url);
    }
  }
}

// One shared connection per relay for the whole app.
export const pool = new RelayPool({ enablePing: true, enableReconnect: true });

import { expect, it, vi } from 'vitest';

const net = vi.hoisted(() => {
  const net = { delay: 100, made: [] as { url: string; at: number; open: boolean }[], open: new Set<unknown>() };

  class FakeSocket {
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 0;
    onopen: (() => void) | null = null;
    onclose: ((e: unknown) => void) | null = null;
    onerror: (() => void) | null = null;
    onmessage: ((e: unknown) => void) | null = null;
    constructor(public url: string) {
      net.made.push({ url, at: Date.now(), open: false });
      setTimeout(() => {
        if (this.readyState === 0) {
          this.readyState = 1;
          net.open.add(this);
          this.onopen?.();
        }
      }, net.delay);
    }

    send(text: string) {
      const [kind, id] = JSON.parse(text);

      setTimeout(() => {
        if (this.readyState !== 1) {
          return;
        }

        if (kind === 'REQ') {
          this.onmessage?.({ data: JSON.stringify(['EOSE', id]) });
        }

        if (kind === 'EVENT') {
          this.onmessage?.({ data: JSON.stringify(['OK', id.id, true, '']) });
        }
      }, 50);
    }

    close() {
      this.readyState = 3;
      net.open.delete(this);
      setTimeout(() => this.onclose?.({}), 0);
    }
  }
  Object.assign(globalThis, { WebSocket: FakeSocket, window: globalThis });
  return net;
});

it('a relay looked at while its connection opens keeps that one, instead of opening another every check', async () => {
  // With modules of its own: the pool takes the page's WebSocket as it loads.
  vi.resetModules();

  const { RELAYS } = await import('../../src/core/nostr/config.ts');
  const { listen } = await import('../../src/core/nostr/listen.ts');
  const { listening } = await import('../../src/core/nostr/listening.ts');
  const { pool } = await import('../../src/core/nostr/pool.ts');
  const { renewRelays } = await import('../../src/core/nostr/renewRelays.ts');

  vi.useFakeTimers();
  net.delay = 1500;
  listen(new Map([['a'.repeat(64), new Uint8Array(32)]]), () => undefined);
  await vi.advanceTimersByTimeAsync(500);
  // The device says it is back online.
  void renewRelays();
  net.delay = 200;
  await vi.advanceTimersByTimeAsync(60_000);

  const before = net.made.length;

  await vi.advanceTimersByTimeAsync(10 * 60_000);

  const made = net.made.length - before;
  const open = net.open.size;

  window.clearInterval(listening.timer);
  listening.timer = 0;
  pool.close(RELAYS);
  vi.useRealTimers();
  expect({ made, open }).toEqual({ made: 0, open: RELAYS.length });
});

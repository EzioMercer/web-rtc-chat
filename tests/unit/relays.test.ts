import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RELAY_OPEN_MS, RELAY_TEST_MS, RELAYS } from '../../src/core/nostr/config.ts';
import { checkRelays } from '../../src/core/nostr/checkRelays.ts';
import { listen } from '../../src/core/nostr/listen.ts';
import { publishToMailbox } from '../../src/core/nostr/publishToMailbox.ts';
import { renewRelays } from '../../src/core/nostr/renewRelays.ts';
import { stopListening } from '../../src/core/nostr/stopListening.ts';

type Params = { oneose?: () => void; onclose?: (reasons: unknown) => void };

// The relay pool as the app uses it: which relays are connected, which of them still answer, and the subscriptions open
// on each.
const fake = vi.hoisted(() => {
  const connected = new Set<string>();
  const dead = new Set<string>();
  const subs: { url: string; mailboxes: string[]; open: boolean; params: Params }[] = [];
  const opened: string[] = [];
  const asked: string[] = [];

  const drop = (url: string) => {
    connected.delete(url);
    subs.filter(sub => sub.url === url && sub.open).forEach((sub) => {
      sub.open = false;
      sub.params.onclose?.([]);
    });
  };

  const pool = {
    listConnectionStatus: () => new Map([...connected].map(url => [url, true])),
    subscribeMany: ([url]: string[], filter: { '#p': string[] }, params: Params) => {
      const sub = { url, mailboxes: filter['#p'], open: true, params };

      subs.push(sub);

      if (!connected.has(url)) {
        opened.push(url);
        connected.add(url);
        dead.delete(url);
      }

      if (!dead.has(url)) {
        queueMicrotask(() => params.oneose?.());
      }

      return {
        close: () => {
          sub.open = false;
          params.onclose?.([]);
        },
      };
    },
    ensureRelay: (url: string) => Promise.resolve({
      connected: true,
      subscribe: (_filters: unknown, params: Params) => {
        asked.push(url);

        if (!dead.has(url)) {
          queueMicrotask(() => params.oneose?.());
        }

        return { close: () => params.onclose?.('closed by caller') };
      },
    }),
    close: (urls: string[]) => urls.forEach(drop),
    publish: (urls: string[]) => urls.map(url => (
      connected.has(url) && !dead.has(url) ? Promise.resolve('') : Promise.reject(new Error('publish timed out'))
    )),
  };

  return { pool, connected, dead, subs, opened, asked, drop };
});

vi.mock('../../src/core/nostr/pool.ts', () => ({ pool: fake.pool }));

const mailboxes = (...names: string[]) => new Map(names.map(name => [name, new Uint8Array(32)]));

const openOn = (url: string) => fake.subs.filter(sub => sub.url === url && sub.open);

const settle = () => vi.advanceTimersByTimeAsync(0);

// Once: the stopwatch goes on from test to test.
vi.useFakeTimers();
vi.stubGlobal('window', globalThis);

beforeEach(async () => {
  stopListening();
  // Whatever was opened by the last test is long ago.
  await vi.advanceTimersByTimeAsync(RELAY_OPEN_MS);
  fake.dead.clear();
  listen(mailboxes('a', 'b'), () => undefined);
  await settle();
  fake.opened.length = 0;
  fake.subs.splice(0, fake.subs.length, ...fake.subs.filter(sub => sub.open));
  fake.asked.length = 0;
});

describe('listening on the relays', () => {
  it('has one subscription on each, and leaves them alone while they work', () => {
    expect(RELAYS.length).toBeGreaterThan(1);
    RELAYS.forEach(url => expect(openOn(url)).toHaveLength(1));
    listen(mailboxes('b', 'a'), () => undefined);
    checkRelays();
    expect(fake.subs).toHaveLength(RELAYS.length);
  });

  it('listens again only on the relay that dropped', async () => {
    fake.drop(RELAYS[1]);
    checkRelays();
    await settle();
    expect(fake.opened).toEqual([RELAYS[1]]);
    expect(fake.subs).toHaveLength(RELAYS.length + 1);
    RELAYS.forEach(url => expect(openOn(url)).toHaveLength(1));
  });

  it('listens again on a connected relay that closed our subscription', async () => {
    openOn(RELAYS[2])[0].params.onclose?.([]);
    openOn(RELAYS[2])[0].open = false;
    checkRelays();
    await settle();
    expect(fake.opened).toEqual([]);
    RELAYS.forEach(url => expect(openOn(url)).toHaveLength(1));
  });

  it('closes the old subscriptions only once the new ones answer', async () => {
    fake.dead.add(RELAYS[0]);
    listen(mailboxes('a', 'c'), () => undefined);
    await settle();
    expect(openOn(RELAYS[0]).map(sub => sub.mailboxes)).toEqual([['a', 'b'], ['a', 'c']]);
    expect(openOn(RELAYS[1]).map(sub => sub.mailboxes)).toEqual([['a', 'c']]);
  });

  it('stops everywhere, and nothing opens a relay again until it listens', async () => {
    stopListening();
    checkRelays();
    await renewRelays();
    expect(fake.subs.filter(sub => sub.open)).toEqual([]);
    expect(fake.connected.size).toBe(0);
  });
});

describe('renewRelays', () => {
  it('leaves relays that answer as they are', async () => {
    await renewRelays();
    expect(fake.asked).toEqual(RELAYS);
    expect(fake.opened).toEqual([]);
    expect(fake.subs).toHaveLength(RELAYS.length);
  });

  it('opens only the dead one again, after waiting a moment for its answer', async () => {
    fake.dead.add(RELAYS[3]);

    const done = renewRelays();

    await vi.advanceTimersByTimeAsync(RELAY_TEST_MS - 1);
    expect(fake.opened).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(fake.opened).toEqual([RELAYS[3]]);
    RELAYS.forEach(url => expect(openOn(url)).toHaveLength(1));
  });

  it('opens one that isn\'t connected at once', async () => {
    fake.drop(RELAYS[0]);
    void renewRelays();
    await settle();
    expect(fake.opened).toEqual([RELAYS[0]]);
  });

  it('listens again on one that answers but closed our subscription', async () => {
    openOn(RELAYS[2])[0].params.onclose?.([]);
    openOn(RELAYS[2])[0].open = false;
    await renewRelays();
    await settle();
    expect(fake.opened).toEqual([]);
    expect(fake.subs).toHaveLength(RELAYS.length + 1);
    RELAYS.forEach(url => expect(openOn(url)).toHaveLength(1));
  });

  it('tests once when asked twice, and doesn\'t start over with one being opened', async () => {
    fake.drop(RELAYS[0]);
    void renewRelays();
    await renewRelays();
    expect(fake.asked).toEqual(RELAYS.slice(1));

    // Its connection isn't open yet.
    fake.connected.delete(RELAYS[0]);
    await renewRelays();
    expect(fake.opened).toEqual([RELAYS[0]]);
    await vi.advanceTimersByTimeAsync(RELAY_OPEN_MS);
    await renewRelays();
    expect(fake.opened).toEqual([RELAYS[0], RELAYS[0]]);
  });
});

describe('publishToMailbox', () => {
  const mailbox = '4f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa';

  it('counts the relays that took it, without opening any again', async () => {
    fake.dead.add(RELAYS[0]);
    expect(await publishToMailbox(mailbox, 'hello')).toBe(RELAYS.length - 1);
    expect(fake.asked).toEqual([]);
  });

  it('opens the relays again and sends once more when none took it', async () => {
    RELAYS.forEach(url => fake.dead.add(url));

    const sent = publishToMailbox(mailbox, 'hello');

    await vi.advanceTimersByTimeAsync(RELAY_TEST_MS);
    expect(await sent).toBe(RELAYS.length);
    expect(fake.opened).toEqual(RELAYS);
  });
});

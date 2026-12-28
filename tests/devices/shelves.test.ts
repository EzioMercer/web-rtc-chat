import { describe, expect, it } from 'vitest';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { Shelf } from '../../src/core/chat/Shelf.ts';
import { type Message, MessageKind } from '../../src/core/chat/types.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import { shelfFrom } from '../../src/store/chat/shelfFrom.ts';
import { shelfMessages } from '../../src/store/chat/shelfMessages.ts';
import { shelfUpTo } from '../../src/store/chat/shelfUpTo.ts';
import type { ShelfEdge, ShelfNewerEdge, ShelfPart } from '../../src/store/thunks/pages/types.ts';
import { Period } from '../../src/utils/Period.ts';
import { periodStart } from '../../src/utils/periodStart.ts';
import type { Device } from './harness/createDevice.ts';
import { createWorld } from './harness/createWorld.ts';

const NOTES = 400;

const text = (message: Message) => (message.kind === MessageKind.Text ? message.text : '');

const links = (device: Device) => shelfMessages(device.state.chat, NOTES_KEY, Shelf.Links);

const isLink = (n: number) => n % 3 === 0;

const written = Array.from({ length: NOTES }, (_, n) => (isLink(n) ? `www.site-${n}.com` : `note ${n}`));

const expected = written.filter((_, n) => isLink(n));

// Written in one month, when they are written over several.
const IN_MONTH = 50;

// A device with a long chat (its notes), written at once or over several months, opened again, so only its newest page
// is loaded (`whole`: and then all of it).
const longChat = async ({ months = false, whole = false } = {}) => {
  const { device: make, clock } = await createWorld();
  const device = await make('anna', 1);

  // The app is closed meanwhile, so the time passes at once.
  const reopen = async (after: number) => {
    await clock.pass(5_000);
    device.close();
    await clock.pass(after);
    await device.open();
  };

  await device.finish(app => app.setupIdentity({ mode: ProtectionMode.Device }));

  for (const [n, words] of written.entries()) {
    if (months && n > 0 && n % IN_MONTH === 0) {
      await reopen(31 * 24 * 60 * 60_000);
    }

    device.do(app => app.sendMessage(NOTES_KEY, words));
  }

  await reopen(0);

  while (whole && device.state.chat[NOTES_KEY]?.gaps.length) {
    await device.finish(app => app.loadOlder(NOTES_KEY, device.messages(NOTES_KEY)[0].id));
  }

  return { device, clock };
};

// Reads the whole list from its newest end; how many were loaded after each page.
const readOlder = async (device: Device, from: ShelfEdge | null = null) => {
  const pages: number[] = [];
  let edge = from;

  do {
    const before: ShelfEdge | null = edge;

    edge = await device.finish(app => app.loadShelfOlder(NOTES_KEY, Shelf.Links, before));
    pages.push(links(device).length);
  } while (edge);

  return pages;
};

// The part of the list that is read, as it is drawn (but the oldest first).
const drawn = (device: Device, { older, newer }: ShelfPart) => {
  const loaded = links(device);

  return loaded.slice(older ? shelfFrom(loaded, older) : 0, newer ? shelfUpTo(loaded, newer) : loaded.length);
};

// How many links were written after this one in its month.
const restOfMonth = (link: string) => {
  const from = written.indexOf(link) + 1;

  return written.slice(from, Math.ceil(from / IN_MONTH) * IN_MONTH).filter(words => words.startsWith('www')).length;
};

const monthOf = (message: Message) => periodStart(message.at, Period.Month);

describe('a chat\'s list', () => {
  it('is read from the saved chat page by page, with nothing missing after its edge', async () => {
    const { device } = await longChat();

    expect(device.messages(NOTES_KEY).length).toBeLessThan(NOTES / 4);

    let edge: ShelfEdge | null = null;
    const pages: number[] = [];

    do {
      const before: ShelfEdge | null = edge;

      edge = await device.finish(app => app.loadShelfOlder(NOTES_KEY, Shelf.Links, before));

      const loaded = links(device).map(text);

      pages.push(loaded.length);
      expect(loaded).toEqual(expected.slice(-loaded.length));
    } while (edge);

    expect(pages).toEqual([50, 100, expected.length]);
    // The rest of the chat stays where it is.
    expect(device.messages(NOTES_KEY).length).toBeLessThan(NOTES / 2 + 50);
  });

  it('follows an edit and a deletion', async () => {
    const { device, clock } = await longChat();
    const [first, second] = device.messages(NOTES_KEY).filter(message => text(message).startsWith('note'));
    const linked = device.messages(NOTES_KEY).filter(message => text(message).startsWith('www'))[0];

    await device.finish(app => app.editMessage(NOTES_KEY, first.id, 'now with www.late.org'));
    await device.finish(app => app.editMessage(NOTES_KEY, linked.id, 'no link any more'));
    device.do(app => app.deleteMessage(NOTES_KEY, second.id));
    await clock.pass(5_000);
    device.close();
    await device.open();
    await readOlder(device);

    const found = links(device).map(text);

    expect(found).toHaveLength(expected.length);
    expect(found).toContain('now with www.late.org');
    expect(found).not.toContain(text(linked));
  });
});

describe.each([['saved', false], ['loaded', true]])('a month of a list, of a chat all %s', (_, whole) => {
  it('is gone to without what is between, and read on both ways', async () => {
    const { device } = await longChat({ months: true, whole });
    const months = [...await device.finish(app => app.chatPeriods(NOTES_KEY, 0, Infinity, Period.Month, Shelf.Links))]
      .sort((a, b) => a - b);
    const span = await device.finish(app => app.chatSpan(NOTES_KEY, Shelf.Links));

    expect(months).toHaveLength(NOTES / IN_MONTH);
    expect(periodStart(span?.first ?? 0, Period.Month)).toBe(months[0]);
    expect(periodStart(span?.last ?? 0, Period.Month)).toBe(months.at(-1));

    // The third: its last link is where what is read ends.
    const part = await device.finish(app => app.loadShelfUntil(NOTES_KEY, Shelf.Links, months[3]));

    if (!part?.newer) {
      throw new Error('Nothing read, or up to the newest');
    }

    const there = drawn(device, part);
    const last = expected.indexOf(text(there.at(-1) as Message));

    expect(monthOf(there.at(-1) as Message)).toBe(months[2]);
    expect(there.map(text)).toEqual(expected.slice(last + 1 - there.length, last + 1));
    expect(part.newer.skipped).toBe(0);

    if (!whole) {
      expect(links(device).length).toBeLessThan(expected.length);
    }

    // On to the newest, each page right after the one before.
    let newer: ShelfNewerEdge | null = part.newer;

    while (newer) {
      const before: ShelfNewerEdge = newer;
      const count = drawn(device, { ...part, newer }).length;

      newer = await device.finish(app => app.loadShelfNewer(NOTES_KEY, Shelf.Links, before));

      const now = drawn(device, { ...part, newer });

      expect(now.map(text)).toEqual(expected.slice(last + 1 - there.length).slice(0, now.length));
      expect(now.length).toBeGreaterThan(count);
      expect(now.length).toBeLessThanOrEqual(count + 50);
      // How many of its month's come after what is read, so a grid keeps its columns.
      expect(newer?.skipped ?? 0).toBe(newer ? restOfMonth(text(now.at(-1) as Message)) : 0);
    }

    expect(drawn(device, { ...part, newer: null })).toHaveLength(expected.length - (last + 1 - there.length));
    await readOlder(device, part.older);
    expect(links(device).map(text)).toEqual(expected);
  });

  it('older than everything has nothing to go to', async () => {
    const { device } = await longChat({ whole });

    expect(await device.finish(app => app.loadShelfUntil(NOTES_KEY, Shelf.Links, 1))).toBeNull();
    // Later than everything: the newest page.
    expect(await device.finish(app => app.loadShelfUntil(NOTES_KEY, Shelf.Links, Number.MAX_SAFE_INTEGER)))
      .toMatchObject({ newer: null, older: { id: links(device).at(-50)?.id } });
  });
});

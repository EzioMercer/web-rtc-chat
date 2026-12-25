import { describe, expect, it } from 'vitest';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { Shelf } from '../../src/core/chat/Shelf.ts';
import { type Message, MessageKind } from '../../src/core/chat/types.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import { shelfMessages } from '../../src/store/chat/shelfMessages.ts';
import type { ShelfEdge } from '../../src/store/thunks/pages/loadShelf.ts';
import type { Device } from './harness/createDevice.ts';
import { createWorld } from './harness/createWorld.ts';

const NOTES = 400;

const text = (message: Message) => (message.kind === MessageKind.Text ? message.text : '');

const links = (device: Device) => shelfMessages(device.state.chat, NOTES_KEY, Shelf.Links).map(text);

const isLink = (n: number) => n % 3 === 0;

const written = Array.from({ length: NOTES }, (_, n) => (isLink(n) ? `www.site-${n}.com` : `note ${n}`));

const expected = written.filter((_, n) => isLink(n));

// A device with a long chat (its notes), opened again, so only its newest page is loaded.
const longChat = async () => {
  const { device: make, clock } = await createWorld();
  const device = await make('anna', 1);

  await device.finish(app => app.setupIdentity({ mode: ProtectionMode.Device }));

  for (const words of written) {
    device.do(app => app.sendMessage(NOTES_KEY, words));
  }

  await clock.pass(5_000);
  device.close();
  await device.open();

  return { device, clock };
};

describe('a chat\'s list', () => {
  it('is read from the saved chat page by page, with nothing missing after its edge', async () => {
    const { device } = await longChat();

    expect(device.messages(NOTES_KEY).length).toBeLessThan(NOTES / 4);

    let edge: ShelfEdge | null = null;
    const pages: number[] = [];

    do {
      const before: ShelfEdge | null = edge;

      edge = await device.finish(app => app.loadShelf(NOTES_KEY, Shelf.Links, before));

      const loaded = links(device);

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

    let edge: ShelfEdge | null = null;

    do {
      const before: ShelfEdge | null = edge;

      edge = await device.finish(app => app.loadShelf(NOTES_KEY, Shelf.Links, before));
    } while (edge);

    const found = links(device);

    expect(found).toHaveLength(expected.length);
    expect(found).toContain('now with www.late.org');
    expect(found).not.toContain(text(linked));
  });
});

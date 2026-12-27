import { describe, expect, it } from 'vitest';
import { FileError, type FileMessage, FileStatus, MessageKind } from '../../src/core/chat/types.ts';
import { SMALLER_LEAST_BYTES } from '../../src/core/media/config.ts';
import { TURN_FILE_LIMIT } from '../../src/core/webrtc/config.ts';
import { createPair, found, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';

// How long the photos of these tests take to be made smaller, unless they say otherwise.
const SLOW = 30_000;
const BYTES = SMALLER_LEAST_BYTES * 3;
// What one becomes (see harness/pictures): 1600 × 1200 pixels, a byte for every 20.
const SMALL = { name: 'beach.jpg', size: 96_000, mime: 'image/jpeg', frame: { width: 1600, height: 1200 } };

const photo = (side: Side, name = 'beach.png', size = BYTES, type = 'image/png') => (
  side.file(name, new Uint8Array(size).fill(7), type)
);

const send = async (side: Side, files: File[], extra = {}, chat = side.chat) => {
  const before = side.messages(chat).length;

  await side.finish(app => app.sendFiles(chat, files, extra));

  return side.messages(chat).slice(before).map(({ id }) => id);
};

const fileOf = (side: Side, from: Side, id: string) => found(side, from, id) as FileMessage | undefined;

const arrived = ({ anna, boris, eventually }: Pair, id: string) => eventually('the photo is there', () => (
  [anna, boris].every(side => side.isOpen && fileOf(side, anna, id)?.status === FileStatus.Done) && !stillWaits(anna)
));

const startSlowly = async () => {
  const pair = await createPair();

  pair.anna.drawIn(SLOW);

  return pair;
};

describe('a photo sent smaller', () => {
  it('holds its place on both sides while it is made, and arrives as what it became', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;
    const [id] = await send(anna, [photo(anna)], { caption: 'Look' });

    anna.do(app => app.sendMessage(anna.chat, 'And this'));
    await clock.pass(1_000);

    expect(fileOf(anna, anna, id)).toMatchObject({ name: 'beach.png', size: BYTES, making: 0 });
    expect(boris.messages(boris.chat)).toMatchObject([
      { kind: MessageKind.File, making: 0, caption: 'Look', status: FileStatus.Transferring },
      { text: 'And this' },
    ]);
    expect(fileOf(boris, anna, id)?.at).toBeLessThanOrEqual(boris.messages(boris.chat)[1].at);

    await arrived(pair, id);

    for (const side of [anna, boris]) {
      expect(fileOf(side, anna, id)).toMatchObject(SMALL);
      expect(fileOf(side, anna, id)).not.toHaveProperty('making');
      await clock.pass(1_000);
      await side.reload();

      const file = fileOf(side, anna, id) as FileMessage;
      const content = await side.wait(side.app.loadFileBlob(side.chat, file));

      expect(file).toMatchObject({ ...SMALL, status: FileStatus.Done, caption: 'Look' });
      expect(content.size).toBe(SMALL.size);
      expect(side.messages(side.chat)).toHaveLength(2);
    }
  });

  it('goes as it is when chosen so, and one that is small already always does', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const [little] = await send(anna, [photo(anna, 'little.png', SMALLER_LEAST_BYTES - 1)]);

    anna.do(app => app.sendSmallerChosen(false));

    const [whole] = await send(anna, [photo(anna)]);

    await arrived(pair, little);
    await arrived(pair, whole);
    expect(fileOf(boris, anna, little)).toMatchObject({ name: 'little.png', size: SMALLER_LEAST_BYTES - 1 });
    expect(fileOf(boris, anna, whole)).toMatchObject({ name: 'beach.png', size: BYTES, mime: 'image/png' });

    // This device remembers it.
    await pair.clock.pass(1_000);
    await anna.reload();
    expect(anna.state.settings.sendSmaller).toBe(false);
  });

  it('goes as it is when it moves: only its first picture would be left', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const moving = new Uint8Array(BYTES);

    // An extended WebP whose flags say it moves.
    moving.set(new TextEncoder().encode('RIFF....WEBPVP8X'));
    moving[20] = 0x02;

    const [id] = await send(anna, [anna.file('wave.webp', moving, 'image/webp')]);

    await arrived(pair, id);
    expect(fileOf(boris, anna, id)).toMatchObject({ name: 'wave.webp', size: BYTES, mime: 'image/webp' });
  });

  it('chosen offline is made at once, and goes when they are there', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;

    boris.goOffline();
    await clock.pass(60_000);

    const [id] = await send(anna, [photo(anna)]);

    await clock.pass(SLOW + 1_000);
    expect(fileOf(anna, anna, id)).toMatchObject({ ...SMALL, status: FileStatus.Waiting });
    // Only the copy is saved: it goes though the app was closed since.
    await anna.reload();
    boris.goOnline();
    await pair.connect();
    await arrived(pair, id);
    expect(fileOf(boris, anna, id)).toMatchObject(SMALL);
  });

  it('keeps its place though the connection breaks while it is made', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock, network } = pair;
    const [id] = await send(anna, [photo(anna)]);

    await clock.pass(1_000);
    network.cut();
    await pair.eventually('it broke', () => !pair.isConnected());
    expect(fileOf(anna, anna, id)).toMatchObject({ status: FileStatus.Waiting, making: 0 });
    await pair.connect();
    await clock.pass(1_000);
    expect(fileOf(boris, anna, id)).toMatchObject({ status: FileStatus.Transferring, making: 0 });
    await arrived(pair, id);
    expect(boris.messages(boris.chat)).toHaveLength(1);
    expect(fileOf(boris, anna, id)).toMatchObject(SMALL);
  });

  it('stops for good when the app is closed while it is made, and goes from their side', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;
    const [id] = await send(anna, [photo(anna)]);

    await clock.pass(1_000);
    expect(fileOf(boris, anna, id)).toBeDefined();
    await anna.reload();
    expect(fileOf(anna, anna, id)).toMatchObject({ status: FileStatus.Failed, error: FileError.Interrupted });
    expect(fileOf(anna, anna, id)).not.toHaveProperty('making');
    await pair.connect();
    await pair.eventually('gone there', () => fileOf(boris, anna, id) === undefined && !stillWaits(anna));
  });

  it('deleted while it is made is gone on both sides, and never comes', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;
    const [first, second] = await send(anna, [photo(anna, 'a.png'), photo(anna, 'b.png')]);

    await clock.pass(1_000);
    await anna.finish(app => app.deleteMessage(anna.chat, first));
    await arrived(pair, second);
    await clock.pass(SLOW);
    expect(anna.messages(anna.chat).map(({ id }) => id)).toEqual([second]);
    expect(boris.messages(boris.chat).map(({ id }) => id)).toEqual([`p.${second}`]);
  });

  it('they deleted while it was made stays deleted, however long that takes', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;

    anna.drawIn(5 * 60_000);

    const [id] = await send(anna, [photo(anna)]);

    await clock.pass(1_000);
    await boris.finish(app => app.deleteMessage(boris.chat, `p.${id}`));
    pair.network.cut();
    await pair.connect();
    await pair.eventually('it went', () => fileOf(anna, anna, id)?.status === FileStatus.Done);
    expect(boris.messages(boris.chat).filter(({ kind }) => kind !== MessageKind.Deleted)).toEqual([]);
  });

  it('they deleted for everyone while it was made is gone here too, and never goes', async () => {
    const pair = await startSlowly();
    const { anna, boris, clock } = pair;

    anna.do(app => app.setLetDelete(true));
    await clock.pass(1_000);

    const [id] = await send(anna, [photo(anna)]);

    await clock.pass(1_000);
    await boris.finish(app => app.deleteMessage(boris.chat, `p.${id}`, true));
    await pair.eventually('gone here', () => fileOf(anna, anna, id) === undefined);
    await clock.pass(SLOW * 2);
    expect(anna.messages(anna.chat).filter(({ kind }) => kind !== MessageKind.Deleted)).toEqual([]);
    expect(boris.messages(boris.chat).filter(({ kind }) => kind !== MessageKind.Deleted)).toEqual([]);
    expect(stillWaits(anna)).toBe(false);
  });

  it('goes through the TURN relay when it is small enough then', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;

    network.throughRelay(true);
    network.cut();
    await pair.connect();
    await pair.clock.pass(1_000);

    const [id] = await send(anna, [photo(anna, 'beach.png', TURN_FILE_LIMIT + 1)]);

    await arrived(pair, id);
    expect(fileOf(boris, anna, id)).toMatchObject(SMALL);
  });

  it('in Notes is there at once, and only the copy is kept', async () => {
    const { anna, clock } = await startSlowly();
    const [id] = await send(anna, [photo(anna)], {}, 'notes');

    const note = () => anna.messages('notes').find(message => message.id === id);

    expect(note()).toMatchObject({ status: FileStatus.Done, making: 0 });
    await clock.pass(SLOW + 1_000);
    await anna.reload();
    await anna.finish(app => app.loadOlder('notes', id));
    expect(note()).toMatchObject({ ...SMALL, status: FileStatus.Done });
    expect(note()).not.toHaveProperty('making');
  });
});

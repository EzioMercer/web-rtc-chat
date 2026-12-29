import { describe, expect, it } from 'vitest';
import { FileError, type FileMessage, FileStatus, MessageKind } from '../../src/core/chat/types.ts';
import { SMALLER_LEAST_BYTES, SMALLER_VIDEO_LEAST_BYTES } from '../../src/core/media/config.ts';
import { Outlook } from '../../src/core/media/smaller/Outlook.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import { Permission } from '../../src/core/privacy/types.ts';
import { TURN_FILE_LIMIT } from '../../src/core/webrtc/config.ts';
import { createPair, found, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';
import { SMALL_VIDEO } from './harness/videos.ts';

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

    anna.do(app => app.setEveryoneMay(Permission.DeleteOurs, true));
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

const FILM = 60_000;
const FILM_BYTES = SMALLER_VIDEO_LEAST_BYTES * 3;
const MADE = { name: 'party.mp4', ...SMALL_VIDEO };

const video = (side: Side, name = 'party.mov') => (
  side.file(name, new Uint8Array(FILM_BYTES).fill(9), 'video/quicktime')
);

const startFilming = async (film = {}) => {
  const pair = await createPair();

  pair.anna.filmIn({ ms: FILM, ...film });

  return pair;
};

// Its content as each side has it saved, after its app was closed.
const savedAlike = async (pair: Pair, id: string) => {
  const contents: string[] = [];

  for (const side of [pair.anna, pair.boris]) {
    await pair.clock.pass(1_000);
    await side.reload();

    const content = await side.wait(side.app.loadFileBlob(side.chat, fileOf(side, pair.anna, id) as FileMessage));

    contents.push(Buffer.from(await content.arrayBuffer()).toString('base64'));
  }

  return contents[0] === contents[1];
};

const contentsSaved = (side: Side) => side.wait(side.app.fileStore.owners());

describe('a video sent smaller', () => {
  it('holds its place while it is made, says how far that is, and is never whole in memory', async () => {
    const pair = await startFilming();
    const { anna, boris, clock } = pair;
    const [id] = await send(anna, [video(anna)], { caption: 'Look' });

    anna.do(app => app.sendMessage(anna.chat, 'And this'));
    await clock.pass(FILM / 2 + 1_000);
    expect(fileOf(anna, anna, id)).toMatchObject({ name: 'party.mov', size: FILM_BYTES, making: 49 });
    expect(boris.messages(boris.chat)).toMatchObject([
      { kind: MessageKind.File, making: 0, caption: 'Look', status: FileStatus.Transferring },
      { text: 'And this' },
    ]);
    await arrived(pair, id);

    for (const side of [anna, boris]) {
      expect(fileOf(side, anna, id)).toMatchObject({ ...MADE, caption: 'Look', url: null });
      expect(fileOf(side, anna, id)).not.toHaveProperty('making');
      expect(side.app.memoryFiles.size).toBe(0);
      expect(await contentsSaved(side)).toHaveLength(1);
    }

    expect(await savedAlike(pair, id)).toBe(true);
    expect(fileOf(anna, anna, id)).toMatchObject({ ...MADE, status: FileStatus.Done });
  });

  it('goes as it is where it can\'t be made smaller, or needn\'t', async () => {
    for (const outlook of [Outlook.NotHere, Outlook.AsItIs]) {
      const pair = await startFilming({ outlook });
      const [id] = await send(pair.anna, [video(pair.anna)]);

      await arrived(pair, id);
      expect(fileOf(pair.boris, pair.anna, id)).toMatchObject({ name: 'party.mov', size: FILM_BYTES });
    }
  });

  it('is tried again when that breaks, and still goes and is saved', async () => {
    const pair = await startFilming({ breaks: 1 });
    const [id] = await send(pair.anna, [video(pair.anna)]);

    await arrived(pair, id);
    expect(fileOf(pair.boris, pair.anna, id)).toMatchObject(MADE);
    await pair.clock.pass(1_000);
    expect(await contentsSaved(pair.anna)).toHaveLength(1);
    expect(await savedAlike(pair, id)).toBe(true);
  });

  it('that can\'t be made after all fails and says so, never going as it was, and goes from their side', async () => {
    const pair = await startFilming({ breaks: 2 });
    const { anna, boris, clock } = pair;
    const [id] = await send(anna, [video(anna)]);
    const [note] = await send(anna, [photo(anna)], {}, 'notes');

    await clock.pass(1_000);
    expect(fileOf(boris, anna, id)).toBeDefined();
    await pair.eventually('it failed', () => fileOf(anna, anna, id)?.status === FileStatus.Failed);
    await pair.eventually('gone there', () => fileOf(boris, anna, id) === undefined && !stillWaits(anna));
    await clock.pass(1_000);
    await anna.reload();
    expect(fileOf(anna, anna, id)).toMatchObject({ status: FileStatus.Failed, error: FileError.NotSmaller });
    // Only the photo in Notes is saved: nothing is left of the two tries.
    expect(note).toBeDefined();
    expect(await contentsSaved(anna)).toHaveLength(1);
  });

  it('goes though the device has no room to save it', async () => {
    const pair = await startFilming();
    const [id] = await send(pair.anna, [video(pair.anna)]);

    await pair.clock.pass(1_000);
    pair.anna.fill(true);
    await arrived(pair, id);
    expect(fileOf(pair.boris, pair.anna, id)).toMatchObject(MADE);
  });

  it('stops for good when the app is closed while it is made: nothing of it stays', async () => {
    const pair = await startFilming();
    const { anna, boris, clock } = pair;
    const [id] = await send(anna, [video(anna)]);

    await clock.pass(FILM / 2);
    await anna.reload();
    expect(fileOf(anna, anna, id)).toMatchObject({ status: FileStatus.Failed, error: FileError.Interrupted });
    await pair.connect();
    await pair.eventually('gone there', () => fileOf(boris, anna, id) === undefined && !stillWaits(anna));
    expect(await contentsSaved(anna)).toEqual([]);
  });

  it('deleted while it is made stops at once: the next one needn\'t wait for it', async () => {
    const pair = await startFilming();
    const { anna, boris, clock } = pair;
    const [first, second] = await send(anna, [video(anna, 'a.mov'), video(anna, 'b.mov')]);

    await clock.pass(FILM / 2);
    expect(fileOf(anna, anna, second)).toMatchObject({ making: 0 });
    await anna.finish(app => app.deleteMessage(anna.chat, first));
    await clock.pass(FILM + 5_000);
    expect(fileOf(anna, anna, second)).toMatchObject({ name: 'b.mp4', status: FileStatus.Done });
    expect(boris.messages(boris.chat).map(({ id }) => id)).toEqual([`p.${second}`]);
    expect(await contentsSaved(anna)).toHaveLength(1);
  });

  it('deleted at any moment, also right as it is done, leaves nothing', async () => {
    // The last ones around the moment its last piece is saved and it is tied to its message.
    for (const ms of [1, 60, 500, 1_000, 1_040, 1_045, 1_050, 1_051, 1_055, 1_060, 1_100]) {
      const pair = await startFilming({ ms: 1_000 });
      const { anna, boris, clock } = pair;
      const [id] = await send(anna, [video(anna)]);

      await clock.pass(ms);
      await anna.finish(app => app.deleteMessage(anna.chat, id, true));
      await clock.pass(MINUTE);
      expect([ms, await contentsSaved(anna), await contentsSaved(boris)]).toEqual([ms, [], []]);
      expect(anna.app.memoryFiles.size).toBe(0);
      expect(fileOf(boris, anna, id)?.kind).not.toBe(MessageKind.File);
    }
  });

  it('is still made while the identity goes temporary, and saved once it isn\'t', async () => {
    const pair = await startFilming();
    const { anna, clock } = pair;
    const [id] = await send(anna, [video(anna)], {}, 'notes');

    const note = () => anna.messages('notes').find(message => message.id === id);

    await clock.pass(FILM / 2);
    expect(await anna.finish(app => app.updateProtection({ mode: ProtectionMode.Temporary }))).toBe(true);
    await pair.eventually('made', () => (note() as FileMessage).making === undefined);
    expect(note()).toMatchObject({ ...MADE, status: FileStatus.Done });
    expect(await anna.finish(app => app.updateProtection({ mode: ProtectionMode.Device }))).toBe(true);
    await clock.pass(1_000);
    await anna.reload();
    await anna.finish(app => app.loadOlder('notes', id));
    expect(note()).toMatchObject({ ...MADE, status: FileStatus.Done });
    expect((await anna.wait(anna.app.loadFileBlob('notes', note() as FileMessage))).size).toBe(MADE.size);
  });
});

import { describe, expect, it } from 'vitest';
import { type FileMessage, type Message, MessageKind, NoteType, type TextMessage } from '../../src/core/chat/types.ts';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import type { Device } from './harness/createDevice.ts';
import { createPair, found, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

const PASSWORD = 'a long password';
const PHOTO = Uint8Array.from({ length: 50_000 }, (_, i) => (i * 7) ^ (i >> 5));

const last = (device: Device, chat: string) => device.messages(chat).at(-1)?.id ?? '';

const settled = (pair: Pair) => pair.eventually('nothing waits', () => (
  !stillWaits(pair.anna) && !stillWaits(pair.boris)));

// Makes a backup of these chats and gives the file it downloads.
const makeBackup = async (device: Device, chats: { id: string; media: boolean }[]): Promise<Blob> => {
  expect(await device.finish(app => app.exportBackup(chats, PASSWORD))).toBeNull();

  const { blob } = device.downloads.at(-1) ?? {};

  if (!blob) {
    throw new Error('Nothing was downloaded');
  }

  return blob as unknown as Blob;
};

type Choices = { media?: boolean; fresh?: boolean; include?: string[] };

// Starts to restore `file` as the restore window does, all of its chats unless told which; what `running` resolves
// with is what it says went wrong.
const startRestore = async (device: Device, file: Blob, { media = true, fresh = false, include }: Choices = {}) => {
  const { key, info } = await device.wait(device.app.readBackupPreview(file, PASSWORD));
  const all = [...info.chats.map(({ id }) => id), ...(info.notes ? [NOTES_KEY] : [])];
  const plan = { include: new Set(include ?? all), media, remove: new Set<string>() };

  return {
    running: device.do(app => app.importBackup(file, key, plan, fresh ? { mode: ProtectionMode.Device } : null)),
  };
};

// The same, and waits for it. On a new device (`fresh`) the app opens with it.
const restore = async (device: Device, file: Blob, choices: Choices = {}) => {
  const { running } = await startRestore(device, file, choices);
  const failed = await device.wait(running);

  if (choices.fresh && !failed) {
    device.do(app => app.openRestored(ProtectionMode.Device));
  }

  return failed;
};

// What a chat's messages say, without what only this device's memory has.
const contents = (messages: Message[]) => messages.map((message) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { url, transferred, ...rest } = message as FileMessage;

  return rest;
});

const bytesOf = async (device: Device, chat: string, message: Message | undefined) => {
  const blob = await device.wait(device.app.loadFileBlob(chat, message as FileMessage));

  return new Uint8Array(await blob.arrayBuffer());
};

// A chat with a bit of everything, and Notes.
const talk = async (pair: Pair) => {
  const { anna, boris } = pair;

  anna.do(app => app.sendMessage(anna.chat, 'one two three'));

  const first = last(anna, anna.chat);

  boris.do(app => app.sendMessage(boris.chat, 'Theirs'));
  await settled(pair);

  const theirs = last(boris, boris.chat);

  const picture = anna.file('photo.jpg', PHOTO, 'image/jpeg');
  const voice = boris.file('voice.webm', PHOTO.slice(0, 5_000), 'audio/webm');

  anna.do(app => app.replyStarted({ key: anna.chat, id: first, part: { text: 'two', at: 4 } }));
  await anna.finish(app => app.sendFiles(anna.chat, [picture], { caption: 'Look' }));

  const photo = last(anna, anna.chat);

  await boris.finish(app => app.sendFiles(boris.chat, [voice], {
    note: { type: NoteType.Voice, duration: 3_000, wave: [1, 2, 3] },
  }));
  anna.do(app => app.sendLocation(anna.chat, { lat: 40, lng: 50 }));
  anna.do(app => app.reactToMessage(anna.chat, `p.${theirs}`, '👍'));
  await settled(pair);
  await anna.finish(app => app.editMessage(anna.chat, first, '1 two three'));
  anna.do(app => app.pinMessage(anna.chat, first, true));
  anna.do(app => app.pinMessage(anna.chat, `p.${theirs}`, false));
  boris.do(app => app.seeMessages(boris.chat, `p.${photo}`));
  anna.do(app => app.sendMessage(NOTES_KEY, 'To myself'));
  await anna.finish(app => app.sendFiles(NOTES_KEY, [picture]));
  await settled(pair);
  await pair.clock.pass(1_000);

  return { first, theirs, photo };
};

const everything = (side: Side) => [{ id: side.chat, media: true }, { id: NOTES_KEY, media: true }];

describe('a backup', () => {
  it('brings everything to a new device, which goes on where the old one stopped', async () => {
    const pair = await createPair();
    const { anna, boris, world } = pair;
    const { first, photo } = await talk(pair);
    const file = await makeBackup(anna, everything(anna));
    const before = { chat: contents(anna.messages(anna.chat)), notes: contents(anna.messages(NOTES_KEY)) };
    const { shared, mine } = chatOf(anna.state.chat, anna.chat).pins;

    anna.close();

    const next = Object.assign(await world.device('new', 77), { chat: anna.chat });

    expect(await restore(next, file, { fresh: true })).toBeNull();

    for (let i = 0; i < 2; i += 1) {
      expect(contents(next.messages(anna.chat))).toEqual(before.chat);
      expect(contents(next.messages(NOTES_KEY))).toEqual(before.notes);
      expect(chatOf(next.state.chat, anna.chat).pins).toEqual({ shared, mine });
      expect(await bytesOf(next, anna.chat, next.messages(anna.chat).find(({ id }) => id === photo))).toEqual(PHOTO);
      expect(await bytesOf(next, NOTES_KEY, next.messages(NOTES_KEY)[1])).toEqual(PHOTO);
      // The second time: as it was saved.
      await next.reload();
    }

    // It is Anna for Boris now, and what Anna's chat knew still works.
    boris.do(app => app.selectConversation(boris.chat));
    boris.do(app => app.sendMessage(boris.chat, 'Hello, new device'));
    await pair.eventually('they talk', () => next.messages(next.chat).some(message => (
      message.kind === MessageKind.Text && message.text === 'Hello, new device')));
    await next.finish(app => app.editMessage(next.chat, first, 'one two three four'));
    await pair.eventually('the edit is there', () => (found(boris, anna, first) as TextMessage).edited === 2);
  });

  it('restored over the chat it came from puts back what was there, and drops what came after', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const { photo } = await talk(pair);
    const file = await makeBackup(anna, everything(anna));
    const before = contents(anna.messages(anna.chat));

    await pair.connect();
    anna.do(app => app.sendMessage(anna.chat, 'After the backup'));
    await settled(pair);
    await anna.finish(app => app.deleteMessage(anna.chat, photo));
    expect(await restore(anna, file)).toBeNull();
    expect(contents(anna.messages(anna.chat))).toEqual(before);
    await pair.connect();
    boris.do(app => app.sendMessage(boris.chat, 'Still here'));
    await settled(pair);
    await anna.reload();
    expect(contents(anna.messages(anna.chat)).slice(0, -1)).toEqual(before);
    expect(await bytesOf(anna, anna.chat, anna.messages(anna.chat).find(({ id }) => id === photo))).toEqual(PHOTO);
  });

  it('without media keeps the messages of files, which say that the file isn\'t here', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const { photo } = await talk(pair);
    const file = await makeBackup(anna, [{ id: anna.chat, media: false }]);
    const next = await pair.world.device('new', 77);

    anna.close();
    expect(await restore(next, file, { fresh: true })).toBeNull();
    await next.reload();

    const messages = next.messages(anna.chat);

    expect(messages).toHaveLength(5);
    expect(next.messages(NOTES_KEY)).toEqual([]);
    await expect(bytesOf(next, anna.chat, messages.find(({ id }) => id === photo))).rejects.toThrow();
  });

  it('keeps what waited to be sent: it goes from the new device', async () => {
    const pair = await createPair();
    const { anna, boris, world } = pair;

    boris.close();
    await pair.clock.pass(MINUTE);
    anna.do(app => app.sendMessage(anna.chat, 'Written while they were away'));

    const file = await makeBackup(anna, [{ id: anna.chat, media: true }]);

    anna.close();
    await boris.open();

    const next = await world.device('new', 77);

    expect(await restore(next, file, { fresh: true })).toBeNull();
    next.do(app => app.selectConversation(anna.chat));
    await pair.eventually('it came', () => boris.messages(boris.chat).length === 1);
  });

  it('of one chat leaves the others as they are', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));

    anna.do(app => app.sendMessage(NOTES_KEY, 'Newer'));
    anna.do(app => app.removeChat(anna.chat));
    await pair.clock.pass(1_000);

    const notes = contents(anna.messages(NOTES_KEY));

    expect(await restore(anna, file, { include: [anna.chat] })).toBeNull();
    await anna.reload();
    expect(anna.messages(anna.chat).length).toBeGreaterThan(0);
    expect(contents(anna.messages(NOTES_KEY))).toEqual(notes);
  });

  it('with a wrong password, damaged or cut short changes nothing', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());

    anna.do(app => app.sendMessage(NOTES_KEY, 'Newer'));
    await pair.clock.pass(1_000);

    const before = [anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)));
    const wrong = anna.wait(anna.app.readBackupPreview(file, 'another password'));

    await expect(wrong).rejects.toThrow();

    const asFile = (bytes: Uint8Array<ArrayBuffer>) => anna.file('b.p2pchat', bytes);

    const changed = (at: number) => {
      const bytes = whole.slice();

      bytes[at] ^= 1;

      return bytes;
    };

    const bad = [
      whole.slice(0, whole.length - 1),
      whole.slice(0, whole.length >> 1),
      changed(whole.length - 10),
      changed(whole.length >> 1),
      changed(0),
    ];

    for (const bytes of bad) {
      const failed = await restore(anna, asFile(bytes)).catch((err: unknown) => err);

      expect(failed).toBeTruthy();
      expect([anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)))).toEqual(before);
    }

    await anna.reload();
    expect([anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)))).toEqual(before);
    // Back online after all that.
    await pair.connect();
    anna.do(app => app.sendMessage(anna.chat, 'Fine'));
    await settled(pair);
  });

  it('whose restore is cut by the app closing leaves the old chats or the new ones, whole', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const restored = contents(anna.messages(anna.chat));

    for (const ms of [1, 3, 8, 20, 50]) {
      await pair.connect();
      anna.do(app => app.removeChat(anna.chat));
      boris.do(app => app.sendMessage(boris.chat, `Before cut ${ms}`));
      await settled(pair);

      const old = contents(anna.messages(anna.chat));

      await startRestore(anna, file);
      await clock.pass(ms);
      await anna.reload();

      const now = contents(anna.messages(anna.chat));

      expect([JSON.stringify(old), JSON.stringify(restored)]).toContain(JSON.stringify(now));

      for (const message of now.filter(({ kind }) => kind === MessageKind.File)) {
        expect((await bytesOf(anna, anna.chat, message as Message)).length).toBeGreaterThan(0);
      }
    }
  });
});

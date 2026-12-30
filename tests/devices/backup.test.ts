import { describe, expect, it } from 'vitest';
import {
  type FileMessage,
  FileStatus,
  type Message,
  MessageKind,
  NoteType,
  type TextMessage,
} from '../../src/core/chat/types.ts';
import { RecordType } from '../../src/core/backup/RecordType.ts';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { ProtectionMode } from '../../src/core/identity/types.ts';
import { Permission } from '../../src/core/privacy/types.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';
import { SpeechState } from '../../src/core/speech/SpeechState.ts';
import type { Speech } from '../../src/core/speech/types.ts';
import { ChangeType } from '../../src/core/storage/engineTypes.ts';
import { AppPhase } from '../../src/store/app/types.ts';
import { SessionStatus } from '../../src/store/sessions/types.ts';
import { backupRecords } from '../unit/helpers/backupRecords.ts';
import type { Device } from './harness/createDevice.ts';
import { createPair, found, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';

const PASSWORD = 'a long password';
const PHOTO = Uint8Array.from({ length: 50_000 }, (_, i) => (i * 7) ^ (i >> 5));

// The last message of a chat, or the last file of this name.
const last = (device: Device, chat: string, name?: string) => device.messages(chat).findLast(message => (
  name === undefined || (message.kind === MessageKind.File && message.name === name)))?.id ?? '';

const SPEECH: Speech = { language: 'en', text: 'Hello there', words: [
  { at: 0, length: 5, from: 100, to: 600 },
  { at: 6, length: 5, from: 700, to: 1_200 },
] };

const settled = (pair: Pair) => pair.eventually('nothing waits', () => (
  !stillWaits(pair.anna) && !stillWaits(pair.boris)));

// Makes a backup of these chats and gives the file it downloads.
const makeBackup = async (device: Device, chats: { id: string; media: boolean }[]): Promise<Blob> => {
  expect(await device.finish(app => app.exportBackup(chats, PASSWORD))).toBeNull();
  await device.wait(device.app.backupRun.over());
  expect(device.state.backup).toMatchObject({ job: null, result: { error: null, files: 0 } });

  const { blob } = device.downloads.at(-1) ?? {};

  if (!blob) {
    throw new Error('Nothing was downloaded');
  }

  return blob as unknown as Blob;
};

// Makes a backup, doing `meanwhile` as soon as it has read the chats and its download began: the files are still to
// come.
const useWhileMaking = async (device: Device, chats: { id: string; media: boolean }[], meanwhile: () => void) => {
  let done = false;

  const stop = device.app.store.subscribe(() => {
    if (!done && device.state.backup.job?.total) {
      done = true;
      queueMicrotask(meanwhile);
    }
  });

  expect(await device.finish(app => app.exportBackup(chats, PASSWORD))).toBeNull();
  await device.wait(device.app.backupRun.over());
  stop();
  expect(done).toBe(true);
};

type Choices = {
  media?: boolean;
  fresh?: boolean;
  include?: string[];
  mode?: ProtectionMode.Device | ProtectionMode.Temporary;
};

// Starts to restore `file` as the restore window does, all of its chats unless told which; what `running` resolves
// with is what it says went wrong.
const startRestore = async (
  device: Device,
  file: Blob,
  { media = true, fresh = false, include, mode = ProtectionMode.Device }: Choices = {},
) => {
  const preview = await device.wait(device.app.readBackupPreview(file, PASSWORD));
  const { info } = preview;
  const all = [...info.chats.map(({ id }) => id), ...(info.notes ? [NOTES_KEY] : [])];
  const plan = { include: new Set(include ?? all), media, remove: new Set<string>() };

  return {
    running: device.do(app => app.importBackup(file, preview, plan, fresh ? { mode } : null)),
  };
};

// The same, and waits for all of it, the files too. On a new device (`fresh`) the app opens as soon as its text is
// there.
const restore = async (device: Device, file: Blob, choices: Choices = {}) => {
  const { running } = await startRestore(device, file, choices);
  const failed = await device.wait(running);

  if (choices.fresh && !failed) {
    device.do(app => app.openRestored(ProtectionMode.Device));
  }

  await device.wait(device.app.backupRun.over());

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

// The bytes of a chat's files, in order.
const filesOf = async (device: Device, chat: string) => {
  const files: Uint8Array[] = [];

  for (const message of device.messages(chat).filter(({ kind }) => kind === MessageKind.File)) {
    files.push(await bytesOf(device, chat, message));
  }

  return files;
};

// How many files say that they are still to come from a backup.
const missingFiles = (device: Device) => {
  const { missing, awaited } = device.state.backup;
  const files = missing.reduce((sum, entry) => sum + entry.files, 0);

  expect(Object.values(awaited).flatMap(chat => Object.keys(chat))).toHaveLength(files);

  return files;
};

// Chooses `file` again to bring only what is missing.
const bringRest = async (device: Device, file: Blob) => {
  const preview = await device.wait(device.app.readBackupPreview(file, PASSWORD));
  const failed = await device.finish(app => app.bringMissing(file, preview));

  await device.wait(device.app.backupRun.over());

  return failed;
};

const asFile = (device: Device, bytes: Uint8Array<ArrayBuffer>) => device.file('b.p2pchat', bytes);

const changed = (bytes: Uint8Array<ArrayBuffer>, at: number) => {
  const copy = bytes.slice();

  copy[at] ^= 1;

  return copy;
};

// The backup file `whole`, whose bytes from `at` on come only after `go`: what it is like to use the app while its
// files are still coming.
const slowly = (whole: Uint8Array<ArrayBuffer>, at: number) => {
  let go = () => undefined as void;

  const rest = new Promise<void>((resolve) => {
    go = resolve;
  });

  const file = {
    size: whole.length,
    stream: () => new ReadableStream<Uint8Array>({
      start: (controller) => {
        controller.enqueue(whole.slice(0, at));
        void rest.then(() => {
          controller.enqueue(whole.slice(at));
          controller.close();
        }).catch(() => undefined);
      },
    }),
  };

  return { file: file as unknown as Blob, go };
};

// Where the files' contents begin.
const textLength = (whole: Uint8Array<ArrayBuffer>) => (
  backupRecords(whole).find(({ type }) => type === RecordType.TextEnd)?.end ?? 0
);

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

  it('keeps who is told what was read, on a new device too, and lets nobody delete our messages there', async () => {
    const { ReadMarks, DeleteOurs } = Permission;
    const pair = await createPair();
    const { anna, world } = pair;

    // Boris alone may both.
    for (const permission of [ReadMarks, DeleteOurs]) {
      anna.do(app => app.setEveryoneMay(permission, false));
      anna.do(app => app.setExceptions(permission, [anna.chat]));
    }

    const file = await makeBackup(anna, everything(anna));

    anna.close();

    const next = await world.device('new', 77);

    expect(await restore(next, file, { fresh: true })).toBeNull();
    await next.reload();
    expect(next.state.settings).toMatchObject({ tellSeen: false, letDelete: false });
    expect(next.state.contacts.list[0].allowed).toEqual([ReadMarks]);
  });

  it('brings what is said in voice messages, and what of it was taken away', async () => {
    const pair = await createPair();
    const { anna, world } = pair;

    await talk(pair);

    const voice = last(anna, anna.chat, 'voice.webm');
    const photo = last(anna, NOTES_KEY, 'photo.jpg');

    const say = (speech: Speech) => anna.finish(app => app.keepSpeech(
      { chat: anna.chat, id: voice },
      { state: SpeechState.Written, speech },
    ));

    await say(SPEECH);
    await anna.finish(app => app.keepSpeech({ chat: NOTES_KEY, id: photo }, { state: SpeechState.Removed }));

    const file = await makeBackup(anna, everything(anna));
    const without = await makeBackup(anna, [{ id: anna.chat, media: false }]);

    const spoken = (device: Device) => (
      device.messages(anna.chat).find(({ id }) => id === voice) as FileMessage).speech;

    const stateOf = (device: Device, chat: string, id: string) => device.wait(
      device.app.data.speech(device.app.fileIndex.of(chat, id)?.id ?? ''),
    );

    // Over a text written out since: that one stays, as its sound does.
    await say({ ...SPEECH, text: 'Yello there' });
    expect(await restore(anna, file)).toBeNull();
    expect(spoken(anna)?.text).toBe('Yello there');

    // Over nothing known.
    await anna.wait(anna.app.data.write([{ type: ChangeType.ClearSpeech }]));
    expect(await restore(anna, file)).toBeNull();
    expect(spoken(anna)).toEqual(SPEECH);
    anna.close();

    const next = await world.device('new', 77);

    expect(await restore(next, file, { fresh: true })).toBeNull();

    for (let i = 0; i < 2; i += 1) {
      expect(spoken(next)).toEqual(SPEECH);
      expect(await stateOf(next, NOTES_KEY, photo)).toMatchObject({ state: SpeechState.Removed });

      const { signal } = new AbortController();
      const found = await next.finish(app => app.searchMessages('hell', SearchScope.Voice, 5, signal));

      expect(found.map(({ id }) => id)).toEqual([voice]);
      await next.reload();
    }

    // Kept in memory only.
    const guest = await world.device('guest', 78);

    expect(await restore(guest, file, { fresh: true, mode: ProtectionMode.Temporary })).toBeNull();
    expect(spoken(guest)).toEqual(SPEECH);

    // Without the sound there is no text of it.
    const bare = await world.device('bare', 79);

    expect(await restore(bare, without, { fresh: true })).toBeNull();
    expect(spoken(bare)).toBeUndefined();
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

  it('with a wrong password, or damaged or cut short in its text, changes nothing', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const records = backupRecords(whole);
    const text = records.slice(0, records.findIndex(({ type }) => type === RecordType.TextEnd) + 1);

    anna.do(app => app.sendMessage(NOTES_KEY, 'Newer'));
    await pair.clock.pass(1_000);

    const before = [anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)));
    const wrong = anna.wait(anna.app.readBackupPreview(file, 'another password'));

    await expect(wrong).rejects.toThrow();

    const bad = [
      changed(whole, 0),
      ...text.map(({ start }) => whole.slice(0, start)),
      ...text.map(({ end }) => changed(whole, end - 1)),
    ];

    for (const bytes of bad) {
      const failed = await restore(anna, asFile(anna, bytes)).catch((err: unknown) => err);

      expect(failed).toBeTruthy();
      expect(anna.state.backup).toMatchObject({ job: null, missing: [] });
      expect([anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)))).toEqual(before);
    }

    await anna.reload();
    expect([anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)))).toEqual(before);
    // Back online after all that.
    await pair.connect();
    anna.do(app => app.sendMessage(anna.chat, 'Fine'));
    await settled(pair);
  });

  it('damaged or cut in its files brings its text and the other files; the whole one brings the rest', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const records = backupRecords(whole);
    const contentsAt = records.filter(({ type }) => type === RecordType.Content);
    const chunks = records.filter(({ type }) => type === RecordType.Chunk || type === RecordType.ZippedChunk);
    const before = [anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)));

    // The photo, in the chat and in Notes, and their voice message.
    expect(contentsAt).toHaveLength(2);

    const bad: [Uint8Array<ArrayBuffer>, number[]][] = [
      [whole.slice(0, contentsAt[0].start), [3]],
      [whole.slice(0, contentsAt[1].start), [1, 2]],
      [whole.slice(0, chunks[1].end - 1), [1, 2]],
      [changed(whole, chunks[0].end - 1), [1, 2]],
      [changed(whole, chunks[1].start + 5), [1, 2]],
      // Only the mark at the end: every file is here.
      [whole.slice(0, whole.length - 1), [0]],
    ];

    for (const [bytes, missing] of bad) {
      const next = await pair.world.device(`new ${bytes.length} ${missing}`, 77 + bytes.length);

      expect(await restore(next, asFile(next, bytes), { fresh: true })).toBeNull();

      for (let i = 0; i < 2; i += 1) {
        expect([anna.chat, NOTES_KEY].map(chat => contents(next.messages(chat)))).toEqual(before);
        expect(missing).toContain(missingFiles(next));
        await next.reload();
      }

      next.do(app => app.sendMessage(NOTES_KEY, 'Written since'));
      expect(await bringRest(next, file)).toBeNull();
      expect(missingFiles(next)).toBe(0);
      expect(next.state.backup).toMatchObject({ result: null, missing: [] });
      expect(contents(next.messages(NOTES_KEY)).slice(0, -1)).toEqual(before[1]);
      expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
      expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO]);
      next.close();
    }
  });

  it('says it is damaged, whatever follows the damaged file', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const chunks = backupRecords(whole)
      .filter(({ type }) => type === RecordType.Chunk || type === RecordType.ZippedChunk);
    const said: unknown[] = [];

    // Only Notes and their photo: the voice message, before or after it, isn't wanted.
    for (const { end } of chunks) {
      const next = await pair.world.device(`new ${end}`, end);

      expect(await restore(next, asFile(next, changed(whole, end - 1)), { fresh: true, include: [NOTES_KEY] }))
        .toBeNull();
      said.push([next.state.backup.result?.error?.key ?? null, missingFiles(next)]);
      next.close();
    }

    expect(said).toHaveLength(2);
    expect(said).toContainEqual([null, 0]);
    expect(said).toContainEqual(['errors.backupDamaged', 1]);
  });

  it('holds the chats as they were when it began, while the app is used', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const { first, photo } = await talk(pair);
    const before = { chat: contents(anna.messages(anna.chat)), notes: contents(anna.messages(NOTES_KEY)) };

    await pair.connect();
    await useWhileMaking(anna, everything(anna), () => {
      expect(anna.state.app.paused).toBe(false);
      anna.do(app => app.sendMessage(anna.chat, 'Meanwhile'));
      boris.do(app => app.sendMessage(boris.chat, 'Theirs, meanwhile'));
      void anna.do(app => app.editMessage(anna.chat, first, 'Changed'));
      void anna.do(app => app.deleteMessage(anna.chat, photo));
      anna.do(app => app.removeChat(NOTES_KEY));
    });
    expect(anna.state.backup).toMatchObject({ job: null, result: { error: null, files: 0 } });
    await settled(pair);
    expect(anna.messages(anna.chat).some(({ id }) => id === photo)).toBe(false);

    const next = await pair.world.device('new', 77);

    expect(await restore(next, anna.downloads.at(-1)?.blob as unknown as Blob, { fresh: true })).toBeNull();
    expect(contents(next.messages(anna.chat))).toEqual(before.chat);
    expect(contents(next.messages(NOTES_KEY))).toEqual(before.notes);
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
  });

  it('cancelled while it is made says so and leaves nothing running', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);
    await useWhileMaking(anna, everything(anna), anna.app.backupRun.cancel);
    expect(anna.downloads).toHaveLength(0);
    expect(anna.state.backup).toMatchObject({ job: null, result: { error: { key: 'backup.stopped' } } });
    // The next one works.
    await makeBackup(anna, everything(anna));
  });

  it('opens the app with its text, and the files come while it is used', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const { photo } = await talk(pair);
    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const { file: slow, go } = slowly(whole, textLength(whole));

    anna.close();

    const next = Object.assign(await pair.world.device('new', 77), { chat: anna.chat });
    const { running } = await startRestore(next, slow, { fresh: true });

    expect(await next.wait(running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));
    expect(next.state.backup.job).not.toBeNull();
    expect(missingFiles(next)).toBe(3);
    await expect(bytesOf(next, next.chat, found(next, next, photo))).rejects.toThrow();

    // They talk; a file with content that is still to come brings it to the others that wait for it.
    next.do(app => app.selectConversation(next.chat));
    boris.do(app => app.sendMessage(boris.chat, 'Hello, new device'));
    await pair.eventually('they talk', () => next.messages(next.chat).some(message => (
      message.kind === MessageKind.Text && message.text === 'Hello, new device')));
    await next.finish(app => app.sendFiles(NOTES_KEY, [next.file('again.jpg', PHOTO, 'image/jpeg')]));
    await pair.eventually('the photos are here', () => missingFiles(next) === 1);
    expect(await bytesOf(next, next.chat, found(next, next, photo))).toEqual(PHOTO);

    go();
    await next.wait(next.app.backupRun.over());
    expect(next.state.backup).toMatchObject({ job: null, result: null, missing: [] });

    for (let i = 0; i < 2; i += 1) {
      expect(await filesOf(next, next.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
      expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO, PHOTO]);
      await next.reload();
    }
  });

  it('whose files are still coming lets their messages and chats be deleted, and can be stopped', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const { photo } = await talk(pair);
    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const { file: slow, go } = slowly(whole, textLength(whole));

    expect(await anna.wait((await startRestore(anna, slow)).running)).toBeNull();
    // What is here already isn't brought again: only what was deleted since would be.
    expect(anna.state.backup).toMatchObject({ job: null, missing: [] });
    go();

    anna.close();

    const next = await pair.world.device('new', 77);
    const second = slowly(whole, textLength(whole));

    expect(await next.wait((await startRestore(next, second.file, { fresh: true })).running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));
    await next.finish(app => app.deleteMessage(anna.chat, photo));
    next.do(app => app.removeChat(NOTES_KEY));
    await pair.clock.pass(1_000);
    second.go();
    await next.wait(next.app.backupRun.over());
    expect(missingFiles(next)).toBe(0);
    expect(next.messages(NOTES_KEY)).toEqual([]);
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO.slice(0, 5_000)]);
    await next.reload();
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO.slice(0, 5_000)]);

    // Stopped before anything came.
    const third = slowly(whole, textLength(whole));

    expect(await next.wait((await startRestore(next, third.file)).running)).toBeNull();
    expect(missingFiles(next)).toBe(2);
    next.app.backupRun.cancel();
    third.go();
    await next.wait(next.app.backupRun.over());
    expect(next.state.backup).toMatchObject({ job: null, result: { error: null, files: 2 } });
    expect(await bringRest(next, file)).toBeNull();
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
    expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO]);
  });

  it('that finds no room changes nothing, or stops with the files that came', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());

    const before = anna.state.chat;

    anna.fill(true);
    expect(await restore(anna, file)).toMatchObject({ key: 'restore.noSpace' });
    expect(anna.state.chat).toEqual(before);
    anna.close();

    const next = await pair.world.device('new', 77);
    const { file: slow, go } = slowly(whole, textLength(whole));

    expect(await next.wait((await startRestore(next, slow, { fresh: true })).running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));
    next.fill(true);
    go();
    await next.wait(next.app.backupRun.over());
    expect(next.state.backup).toMatchObject({ job: null, result: { error: { key: 'file.error.notSaved' }, files: 3 } });
    expect(next.messages(anna.chat).length).toBeGreaterThan(3);
    expect(await bringRest(next, file)).toMatchObject({ key: 'restore.noSpace' });

    // Room was made.
    next.fill(false);
    await next.reload();
    expect(missingFiles(next)).toBe(3);
    expect(await bringRest(next, file)).toBeNull();
    expect(missingFiles(next)).toBe(0);
    await next.reload();
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
    expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO]);
  });

  it('restored whole again brings its texts back as they were, and the files still missing', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const { photo } = await talk(pair);
    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const before = [anna.chat, NOTES_KEY].map(chat => contents(anna.messages(chat)));

    anna.close();

    const next = await pair.world.device('new', 77);

    expect(await restore(next, asFile(next, whole.slice(0, textLength(whole))), { fresh: true })).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));
    next.do(app => app.sendMessage(NOTES_KEY, 'Written since'));
    await next.finish(app => app.deleteMessage(anna.chat, photo));
    // Settings does it as it opens.
    next.do(app => app.syncRestores());
    expect(missingFiles(next)).toBe(2);
    expect(await restore(next, file)).toBeNull();
    expect(missingFiles(next)).toBe(0);

    for (let i = 0; i < 2; i += 1) {
      expect([anna.chat, NOTES_KEY].map(chat => contents(next.messages(chat)))).toEqual(before);
      expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
      expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO]);
      await next.reload();
    }
  });

  it('made without a file it could not read is a whole one: restoring it blames nothing', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const { photo } = await talk(pair);

    await anna.wait(anna.app.fileStore.remove([anna.app.fileIndex.of(anna.chat, photo)?.id ?? '']));
    expect(await anna.finish(app => app.exportBackup(everything(anna), PASSWORD))).toBeNull();
    await anna.wait(anna.app.backupRun.over());
    expect(anna.state.backup.result).toMatchObject({ error: null, files: 1 });

    const next = await pair.world.device('new', 77);

    expect(await restore(next, anna.downloads.at(-1)?.blob as unknown as Blob, { fresh: true })).toBeNull();
    expect(next.state.backup.result).toBeNull();
    expect(missingFiles(next)).toBe(0);
  });

  it('restored twice before the app opens brings its files the second time too', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const next = await pair.world.device('new', 77);

    expect(await next.wait((await startRestore(next, file, { fresh: true })).running)).toBeNull();
    await next.wait(next.app.backupRun.over());
    expect(await restore(next, file, { fresh: true })).toBeNull();
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
  });

  it('stops for Delete everything, which leaves nothing of it', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const { file: slow, go } = slowly(whole, textLength(whole) + 100);

    anna.close();

    const next = await pair.world.device('new', 77);

    expect(await next.wait((await startRestore(next, slow, { fresh: true })).running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));

    const gone = next.app.resetApp();

    go();
    await next.wait(gone);
    await next.reload();
    expect(next.state.app.phase).toBe(AppPhase.Setup);
    expect(next.state.backup.missing).toEqual([]);

    // The next identity here has none of it.
    expect(await restore(next, file, { fresh: true, media: false })).toBeNull();
    await next.reload();
    expect(missingFiles(next)).toBe(0);
    expect(next.messages(anna.chat).length).toBeGreaterThan(3);
  });

  it('with a file still to be sent sends it once its content is here', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    boris.close();
    await pair.clock.pass(MINUTE);
    await anna.finish(app => app.sendFiles(anna.chat, [anna.file('photo.jpg', PHOTO, 'image/jpeg')]));

    const file = await makeBackup(anna, [{ id: anna.chat, media: true }]);
    const whole = new Uint8Array(await file.arrayBuffer());
    const { file: slow, go } = slowly(whole, textLength(whole));

    anna.close();
    await boris.open();

    const next = await pair.world.device('new', 77);

    expect(await next.wait((await startRestore(next, slow, { fresh: true })).running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Device));
    next.do(app => app.selectConversation(anna.chat));
    await pair.eventually('they are connected', () => (
      next.state.sessions.status[anna.chat] === SessionStatus.Connected));
    await pair.clock.pass(5_000);
    expect(next.messages(anna.chat)[0]).toMatchObject({ status: FileStatus.Waiting });
    expect(boris.messages(boris.chat)).toHaveLength(0);
    go();
    await pair.eventually('it came', () => (boris.messages(boris.chat)[0] as FileMessage | undefined)?.status
      === FileStatus.Done);
    expect(await filesOf(boris, boris.chat)).toEqual([PHOTO]);
  });

  it('is kept in memory by a temporary identity, and what is missing outlives a change of protection', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await talk(pair);

    const file = await makeBackup(anna, everything(anna));
    const whole = new Uint8Array(await file.arrayBuffer());
    const cut = asFile(anna, whole.slice(0, textLength(whole)));

    anna.close();

    const next = await pair.world.device('new', 77);
    const { running } = await startRestore(next, cut, { fresh: true, mode: ProtectionMode.Temporary });

    expect(await next.wait(running)).toBeNull();
    next.do(app => app.openRestored(ProtectionMode.Temporary));
    await next.wait(next.app.backupRun.over());
    expect(missingFiles(next)).toBe(3);

    // Kept by the change to a saved one, and back.
    expect(await next.finish(app => app.updateProtection({ mode: ProtectionMode.Device }))).toBe(true);
    await next.reload();
    expect(missingFiles(next)).toBe(3);
    expect(await next.finish(app => app.updateProtection({ mode: ProtectionMode.Temporary }))).toBe(true);
    next.do(app => app.syncRestores());
    expect(missingFiles(next)).toBe(3);
    expect(await bringRest(next, file)).toBeNull();
    expect(missingFiles(next)).toBe(0);
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
    expect(await filesOf(next, NOTES_KEY)).toEqual([PHOTO]);

    // Now they are saved with everything else.
    expect(await next.finish(app => app.updateProtection({ mode: ProtectionMode.Device }))).toBe(true);
    await next.reload();
    expect(await filesOf(next, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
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
        if (!anna.state.backup.awaited[anna.chat]?.[message.id]) {
          expect((await bytesOf(anna, anna.chat, message as Message)).length).toBeGreaterThan(0);
        }
      }

      // What was interrupted comes when the same backup is chosen again.
      if (missingFiles(anna)) {
        expect(await bringRest(anna, file)).toBeNull();
        expect(missingFiles(anna)).toBe(0);
        expect(await filesOf(anna, anna.chat)).toEqual([PHOTO, PHOTO.slice(0, 5_000)]);
      }
    }
  });
});

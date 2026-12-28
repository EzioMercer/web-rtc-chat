import { describe, expect, it } from 'vitest';
import { FileStatus, type FileMessage, MessageKind } from '../../src/core/chat/types.ts';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import { MAX_UPLOADS, SMALL_UPLOAD, TURN_FILE_LIMIT } from '../../src/core/webrtc/config.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { Fault } from './harness/createNetwork.ts';
import { createPair, found, isAck, isBatchWith, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { createRandom } from './harness/createRandom.ts';
import { stillWaits } from './harness/stillWaits.ts';

// Bytes that zipping can't make smaller, so they travel as they are.
const noise = (size: number, seed = 1) => {
  const random = createRandom(seed);

  return Uint8Array.from({ length: size }, () => Math.floor(random() * 256));
};

const send = async (side: Side, files: File[], extra = {}) => {
  const before = side.messages(side.chat).length;

  await side.finish(app => app.sendFiles(side.chat, files, extra));

  return side.messages(side.chat).slice(before).map(({ id }) => id);
};

const statusOf = (side: Side, from: Side, id: string) => (found(side, from, id) as FileMessage | undefined)?.status;

const fileOf = (side: Side, id: string) => found(side, side, id) as FileMessage | undefined;

// Offered, but others go first (see uploadTurn).
const isQueued = (side: Side, id: string) => Boolean(fileOf(side, id)?.queued);

const isGoing = (side: Side, id: string) => fileOf(side, id)?.status === FileStatus.Transferring && !isQueued(side, id);

const arrived = (pair: Pair, id: string) => pair.eventually('the file is there', () => [pair.anna, pair.boris]
  .every(side => side.isOpen && statusOf(side, pair.anna, id) === FileStatus.Done) && !stillWaits(pair.anna));

// The bytes `side` has saved of a file `from` sent, read again after its app was closed.
const saved = async (side: Side, from: Side, id: string) => {
  const file = found(side, from, id) as FileMessage;
  const blob = await side.wait(side.app.loadFileBlob(side.chat, file));

  return new Uint8Array(await blob.arrayBuffer());
};

// Breaks the connection at the `n`th message on a file's channel from `from`.
const breakFile = ({ network, clock }: Pair, from: Side, n: number, fault: Fault, then?: () => void) => {
  let seen = 0;

  network.watch((device, _data, label) => {
    if (device !== from.name || label !== 'file') {
      return null;
    }

    seen += 1;

    if (seen !== n) {
      return null;
    }

    network.watch(null);

    if (then) {
      clock.task(then);
    }

    return fault;
  });
};

// How many bytes of files travel from `side` from now on.
const countBytes = ({ network }: Pair, side: Side) => {
  const count = { bytes: 0 };

  network.watch((device, data, label) => {
    if (device === side.name && label === 'file' && typeof data !== 'string') {
      count.bytes += data.byteLength;
    }

    return null;
  });

  return count;
};

describe('a file', () => {
  const BREAKS: { name: string; from: 'anna' | 'boris'; n: number; fault: Fault; gone?: 'anna' | 'boris' }[] = [
    { name: 'the connection breaks before its first message', from: 'anna', n: 1, fault: Fault.Before },
    { name: 'it breaks half way', from: 'anna', n: 4, fault: Fault.Before },
    { name: 'their app goes half way', from: 'anna', n: 4, fault: Fault.After, gone: 'boris' },
    { name: 'our app goes half way', from: 'anna', n: 4, fault: Fault.After, gone: 'anna' },
    { name: 'it breaks at its last bytes', from: 'anna', n: 7, fault: Fault.After },
    { name: 'their app goes at its last bytes', from: 'anna', n: 7, fault: Fault.After, gone: 'boris' },
    { name: 'their "I have it all" is lost', from: 'boris', n: 2, fault: Fault.Before },
    { name: 'their "I have it all" is lost with our app', from: 'boris', n: 2, fault: Fault.Before, gone: 'anna' },
    { name: 'their app goes right after "I have it all"', from: 'boris', n: 2, fault: Fault.After, gone: 'boris' },
  ];

  it.each(BREAKS)('arrives whole, once, though $name', async ({ from, n, fault, gone }) => {
    const pair = await createPair();
    const content = noise(90_000);
    const missing = gone && pair[gone];

    breakFile(pair, pair[from], n, fault, missing?.close);

    const [id] = await send(pair.anna, [pair.anna.file('photo.jpg', content, 'image/jpeg')]);

    if (missing) {
      await pair.eventually('the app is gone', () => !missing.isOpen);
      await pair.clock.pass(1_000);
      await missing.open();
      await pair.connect(missing);
    }

    await arrived(pair, id);

    for (const side of [pair.anna, pair.boris]) {
      await pair.clock.pass(1_000);
      await side.reload();
      expect(side.messages(side.chat)).toHaveLength(1);
      expect(statusOf(side, pair.anna, id)).toBe(FileStatus.Done);
      expect(Buffer.compare(await saved(side, pair.anna, id), content)).toBe(0);
      expect(side.problems).toEqual([]);
    }
  });

  it('comes zipped when that makes it smaller, and is the same after', async () => {
    const pair = await createPair();
    const words = 'the same words again and again '.repeat(4_000);
    const count = countBytes(pair, pair.anna);
    const [id] = await send(pair.anna, [pair.anna.file('words.txt', words, 'text/plain')]);

    await arrived(pair, id);
    expect(count.bytes).toBeLessThan(words.length / 10);
    expect(new TextDecoder().decode(await saved(pair.boris, pair.anna, id))).toBe(words);
  });

  it('saved earlier is read a piece at a time as it goes, never whole', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    boris.close();

    const bytes = noise(FILE_CHUNK * 3 + 7);
    const [id] = await send(anna, [anna.file('big.bin', bytes)]);

    await pair.clock.pass(MINUTE);
    await anna.reload();

    const { fileStore } = anna.app;
    const { read } = fileStore;
    let open = 0;
    let most = 0;
    let reads = 0;

    fileStore.read = async (...args) => {
      open += 1;
      reads += 1;
      most = Math.max(most, open);

      return read(...args).finally(() => {
        open -= 1;
      });
    };
    await boris.open();
    await pair.connect();
    await arrived(pair, id);
    expect(reads).toBe(4);
    expect(most).toBe(1);
    expect(anna.app.memoryFiles.size).toBe(0);
    expect(await saved(boris, anna, id)).toEqual(bytes);
  });

  it('several and a text after them keep their order, the caption on the first', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const files = [70_000, 10, 30_000].map((size, i) => anna.file(`${i}.bin`, noise(size, i)));
    const ids = await send(anna, files, { caption: 'Three of them' });

    anna.do(app => app.sendMessage(anna.chat, 'And this'));

    for (const id of ids) {
      await arrived(pair, id);
    }

    expect(boris.messages(boris.chat).map(message => (message.kind === MessageKind.File
      ? [message.name, message.caption]
      : message.kind === MessageKind.Text && message.text)))
      .toEqual([['0.bin', 'Three of them'], ['1.bin', undefined], ['2.bin', undefined], 'And this']);
  });

  it('of many is offered at once, but only a few are on their way together', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;

    const status = (id: string) => statusOf(anna, anna, id);

    let most = 0;
    let offered = 0;
    let ids: string[] = [];

    network.watch((device, _data, label) => {
      if (device === anna.name && label === 'file') {
        most = Math.max(most, ids.filter(id => isGoing(anna, id)).length);
        offered = Math.max(offered, boris.messages(boris.chat).length);
      }

      return null;
    });
    ids = await send(anna, Array.from({ length: 6 }, (_, i) => anna.file(`${i}.bin`, noise(60_000, i))));
    await pair.eventually('the first ones came', () => status(ids[1]) === FileStatus.Done);

    expect(offered).toBe(6);
    expect(isQueued(anna, ids[5])).toBe(true);

    for (const id of ids) {
      await arrived(pair, id);
    }

    expect(most).toBe(MAX_UPLOADS);
    expect(boris.messages(boris.chat).map(({ id }) => id)).toEqual(ids.map(id => `p.${id}`));
  });

  it('waiting for its turn lets small ones past and can be held back; a break loses only what was sent', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;

    const big = (seed: number) => new Uint8Array(SMALL_UPLOAD + 1).fill(seed);

    const count = countBytes(pair, anna);
    const [first, held, last, small] = await send(anna, [
      anna.file('first.bin', big(1)),
      anna.file('held.bin', big(2)),
      anna.file('last.bin', big(3)),
      anna.file('small.bin', noise(1_000)),
    ]);

    await pair.eventually('the small one came', () => statusOf(anna, anna, small) === FileStatus.Done);
    expect(statusOf(anna, anna, first)).toBe(FileStatus.Transferring);
    expect(isQueued(anna, held)).toBe(true);
    anna.do(app => app.deleteMessage(anna.chat, held));
    await pair.eventually('it is gone there', () => found(boris, anna, held) === undefined);
    network.cut();
    await pair.connect();
    await arrived(pair, first);
    await arrived(pair, last);

    expect(found(anna, anna, held)).toBeUndefined();
    // At most the big one that was on its way went twice; the small one that had arrived never again.
    expect(count.bytes).toBeLessThanOrEqual(3 * big(0).length + 1_000);
    expect(boris.messages(boris.chat).map(({ id }) => id)).toEqual([first, last, small].map(id => `p.${id}`));
    expect(boris.problems).toEqual([]);
  });

  it('of text shows on both sides before it is zipped', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;
    let shown = 0;

    network.watch((device, _data, label) => {
      if (device === anna.name && label === 'file') {
        shown = Math.max(shown, boris.messages(boris.chat).length);
      }

      return null;
    });

    const sending = anna.do(app => app.sendFiles(anna.chat, [anna.file('big.txt', 'words '.repeat(100_000))]));

    // Only promises already kept in between: far too short to zip it.
    for (let i = 0; i < 20 && !anna.messages(anna.chat).length; i += 1) {
      await Promise.resolve();
    }

    expect(anna.messages(anna.chat)).toHaveLength(1);
    await anna.wait(sending);
    await arrived(pair, anna.messages(anna.chat)[0].id);
    expect(shown).toBe(1);
  });

  it('they and we already exchanged isn\'t sent again', async () => {
    const pair = await createPair();
    const content = noise(50_000);
    const [first] = await send(pair.anna, [pair.anna.file('a.bin', content)]);

    await arrived(pair, first);

    const count = countBytes(pair, pair.anna);
    const [second] = await send(pair.anna, [pair.anna.file('b.bin', content)]);

    await arrived(pair, second);
    expect(count.bytes).toBe(0);

    // Each message has the content on its own: one goes, the other stays.
    await pair.boris.finish(app => app.deleteMessage(pair.boris.chat, `p.${first}`));
    await pair.boris.reload();
    expect(Buffer.compare(await saved(pair.boris, pair.anna, second), content)).toBe(0);
  });

  it('they have from somewhere else is sent all the same, so we can\'t tell; unless they skip those', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const content = noise(50_000);

    // Theirs from before: a note to themselves.
    await boris.finish(app => app.sendFiles('notes', [boris.file('mine.bin', content)]));
    await pair.clock.pass(1_000);

    const count = countBytes(pair, anna);
    const [id] = await send(anna, [anna.file('a.bin', content)]);

    await arrived(pair, id);
    expect(count.bytes).toBe(content.length);
    await anna.finish(app => app.deleteMessage(anna.chat, id));
    await boris.finish(app => app.deleteMessage(boris.chat, `p.${id}`));
    boris.do(app => app.skipKnownFilesChosen(true));

    const [again] = await send(anna, [anna.file('a.bin', content)]);

    await arrived(pair, again);
    expect(count.bytes).toBe(content.length);
    expect(Buffer.compare(await saved(boris, anna, again), content)).toBe(0);
  });

  it('too big for the TURN relay goes with the next direct connection, once sent again', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;

    network.throughRelay(true);
    network.cut();
    await pair.connect();
    await pair.clock.pass(1_000);

    const small = await send(anna, [anna.file('small.bin', noise(1_000))]);

    await arrived(pair, small[0]);
    network.cut();
    await pair.clock.pass(10);

    // Chosen while not connected: it is offered with the connection, and taken back once its path is known.
    const [id] = await send(anna, [anna.file('big.bin', new Uint8Array(TURN_FILE_LIMIT + 1))]);

    await pair.connect();
    await pair.eventually('too big', () => statusOf(anna, anna, id) === FileStatus.Failed);
    await pair.eventually('gone there', () => found(boris, anna, id) === undefined && !stillWaits(anna));
    network.throughRelay(false);
    network.cut();
    await pair.connect();
    anna.do(app => app.sendAgain(anna.chat, id));
    await arrived(pair, id);
    expect(boris.messages(boris.chat)).toHaveLength(2);
  });
});

describe('a file taken back before it arrived', () => {
  // They show it from its offer, half of it there, when the connection breaks.
  const half = async (pair: Pair) => {
    const { anna, boris } = pair;

    breakFile(pair, anna, 4, Fault.Before);

    const [id] = await send(anna, [anna.file('photo.jpg', noise(90_000), 'image/jpeg')], { caption: 'Look' });

    await pair.eventually('it broke', () => !pair.isConnected());
    expect(statusOf(boris, anna, id)).toBeDefined();

    return id;
  };

  const gone = (pair: Pair) => pair.eventually('gone on both', () => [pair.anna, pair.boris]
    .every(side => side.isOpen && !side.messages(side.chat).some(({ kind }) => kind === MessageKind.File))
    && !stillWaits(pair.anna));

  it('while they are away goes there too, once they are back', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = await half(pair);

    boris.close();
    await anna.finish(app => app.deleteMessage(anna.chat, id));
    await pair.clock.pass(MINUTE);
    await anna.reload();
    await boris.open();
    await pair.connect(boris);
    await gone(pair);
    await pair.clock.pass(MINUTE);
    await boris.reload();
    expect(boris.messages(boris.chat)).toEqual([]);
    expect(anna.messages(anna.chat)).toEqual([]);
  });

  it('while we are offline makes us connect as soon as we are back', async () => {
    const pair = await createPair();
    const { anna } = pair;
    const id = await half(pair);

    anna.goOffline();
    await anna.finish(app => app.deleteMessage(anna.chat, id));
    await pair.clock.pass(20 * MINUTE);
    anna.goOnline();
    await gone(pair);
  });

  const isStop = isBatchWith(ControlType.FileStop);

  it.each([
    ['breaks before they hear it', (pair: Pair) => pair.breakAt(pair.anna, isStop, Fault.Before)],
    ['breaks before their answer', (pair: Pair) => pair.breakAt(pair.boris, isAck, Fault.Before)],
  ])('goes there though the connection %s', async (_name, breaks) => {
    const pair = await createPair();
    const { anna, clock } = pair;
    let id = '';

    // Deleted while it goes.
    breakFile(pair, anna, 4, Fault.After);
    pair.network.watch((device, _data, label) => {
      if (device === 'anna' && label === 'file' && id && anna.messages(anna.chat).length) {
        pair.network.watch(null);
        breaks(pair);
        clock.task(() => void anna.do(app => app.deleteMessage(anna.chat, id)));
      }

      return null;
    });
    anna.do(app => app.sendFiles(anna.chat, [anna.file('photo.jpg', noise(90_000), 'image/jpeg')]));
    await clock.finish();
    id = anna.messages(anna.chat)[0].id;
    await pair.eventually('it broke', () => !pair.isConnected());
    await pair.eventually('connected again', pair.isConnected);
    await gone(pair);
  });

  it('never offered, needs nothing', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    anna.goOffline();
    await pair.clock.pass(MINUTE);

    const [id] = await send(anna, [anna.file('a.bin', noise(10))]);

    await anna.finish(app => app.deleteMessage(anna.chat, id));
    expect(stillWaits(anna)).toBe(false);
    anna.goOnline();
    await pair.connect();
    expect(boris.messages(boris.chat)).toEqual([]);
  });

  it('that arrived after all stays theirs', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    // Their "I have it all" is lost, so we don't know.
    breakFile(pair, boris, 2, Fault.Before);

    const [id] = await send(anna, [anna.file('a.bin', noise(100))]);

    await pair.eventually('it broke', () => !pair.isConnected());
    await anna.finish(app => app.deleteMessage(anna.chat, id));
    await pair.eventually('connected again', pair.isConnected);
    await pair.eventually('nothing waits', () => !stillWaits(anna));
    expect(statusOf(boris, anna, id)).toBe(FileStatus.Done);
    expect(anna.messages(anna.chat)).toEqual([]);
  });

  it('with its whole chat goes there too', async () => {
    const pair = await createPair();
    const { anna } = pair;

    await half(pair);
    anna.do(app => app.removeChat(anna.chat));
    await gone(pair);
  });

  it('as too big for the relay, then sent again, comes once, at the end', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;

    network.throughRelay(true);
    network.cut();
    await pair.clock.pass(10);

    const [id] = await send(anna, [anna.file('big.bin', new Uint8Array(TURN_FILE_LIMIT + 1))]);

    await pair.connect();
    await pair.eventually('too big', () => statusOf(anna, anna, id) === FileStatus.Failed);
    // Before they hear that it is taken back.
    anna.goOffline();
    network.throughRelay(false);
    boris.do(app => app.sendMessage(boris.chat, 'Where is it?'));
    await pair.clock.pass(MINUTE);
    anna.do(app => app.sendAgain(anna.chat, id));
    anna.goOnline();
    await pair.connect();
    await arrived(pair, id);
    expect(boris.messages(boris.chat).map(({ kind }) => kind)).toEqual([MessageKind.Text, MessageKind.File]);
  });

  it('its caption, edited while it is being prepared, is the new one there', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    anna.do(app => app.sendFiles(anna.chat, [anna.file('a.txt', 'word '.repeat(30_000), 'text/plain')], {
      caption: 'Old',
    }));
    // Its offer has just gone; its bytes haven't.
    await pair.eventually('offered', () => boris.messages(boris.chat).length === 1);

    const { id } = anna.messages(anna.chat)[0];

    await anna.finish(app => app.editMessage(anna.chat, id, 'New'));
    await arrived(pair, id);
    expect(found(boris, anna, id)).toMatchObject({ caption: 'New' });
  });
});

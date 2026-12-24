import { describe, expect, it } from 'vitest';
import { FileStatus, type FileMessage, MessageKind } from '../../src/core/chat/types.ts';
import { TURN_FILE_LIMIT } from '../../src/core/webrtc/config.ts';
import { Fault } from './harness/createNetwork.ts';
import { createPair, found, type Pair, type Side } from './harness/createPair.ts';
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

  it('several and a text after them keep their order, the caption on the first', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const files = [70_000, 10, 30_000].map((size, i) => anna.file(`${i}.bin`, noise(size, i)));
    const ids = await send(anna, files, { caption: 'Three of them' });

    anna.do(app => app.sendMessage(anna.chat, 'And this'));
    await Promise.all(ids.map(() => undefined));

    for (const id of ids) {
      await arrived(pair, id);
    }

    expect(boris.messages(boris.chat).map(message => (message.kind === MessageKind.File
      ? [message.name, message.caption]
      : message.kind === MessageKind.Text && message.text)))
      .toEqual([['0.bin', 'Three of them'], ['1.bin', undefined], ['2.bin', undefined], 'And this']);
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

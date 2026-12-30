import { beforeAll, describe, expect, it } from 'vitest';
import type { ByteSink } from '../../src/core/download/ByteSink.ts';
import type { CollectedBackup } from '../../src/core/backup/collectBackup.ts';
import { BACKUP_FORMAT, PIECES_AHEAD } from '../../src/core/backup/config.ts';
import { jsonRecord } from '../../src/core/backup/jsonRecord.ts';
import type { CollectedContent } from '../../src/core/backup/numberContents.ts';
import { openBackup } from '../../src/core/backup/openBackup.ts';
import { openRecords } from '../../src/core/backup/openRecords.ts';
import { readBackupPreview } from '../../src/core/backup/readBackupPreview.ts';
import { readParts } from '../../src/core/backup/readParts.ts';
import { readText } from '../../src/core/backup/readText.ts';
import { RecordType } from '../../src/core/backup/RecordType.ts';
import { skipText } from '../../src/core/backup/skipText.ts';
import { writeBackup } from '../../src/core/backup/writeBackup.ts';
import { NOTES_KEY } from '../../src/core/chat/config.ts';
import { MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import { SpeechState } from '../../src/core/speech/SpeechState.ts';
import { backupRecords } from './helpers/backupRecords.ts';

const PASSWORD = 'a long password';
const SIGNAL = new AbortController().signal;
const HASH = 'a'.repeat(64);

type Bytes = Uint8Array<ArrayBuffer>;

const bytesOf = (size: number, seed: number): Bytes => Uint8Array.from({ length: size }, (_, i) => (i * 31 + seed)
  ^ (i >> 7));

const content = (id: number, bytes: Bytes, zip = false): CollectedContent => ({
  id,
  size: bytes.length,
  hash: HASH,
  zip,
  read: n => Promise.resolve(bytes.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK)),
});

const BIG = bytesOf(2 * FILE_CHUNK + 100, 1);
const SMALL = bytesOf(3_000, 2);
const TEXT = new Uint8Array(new TextEncoder().encode('the same words again and again '.repeat(500)));

const text = (id: string) => ({ id, kind: MessageKind.Text, from: MessageAuthor.Me, text: `text ${id}`, at: 1 });

const SPEECH = { state: SpeechState.Written, language: 'en', data: '{"l":"en","t":"hi","w":[0,2,0,5]}' };

const makeBackup = async (contents: CollectedContent[]): Promise<CollectedBackup> => ({
  info: {
    id: 'backup-0123456789',
    createdAt: 5,
    textBytes: 100,
    chats: [],
    notes: { messages: 3, media: true, mediaBytes: 9 },
    profile: { info: {}, picture: null, hidden: [] } as unknown as CollectedBackup['info']['profile'],
    tellSeen: true,
  },
  contacts: [],
  chats: [
    await jsonRecord(RecordType.Page, { chat: NOTES_KEY, messages: [text('a'), text('b')] }),
    await jsonRecord(RecordType.Page, { chat: NOTES_KEY, messages: [text('c')] }),
    await jsonRecord(RecordType.Pins, { chat: NOTES_KEY, mine: ['a'] }),
    await jsonRecord(RecordType.Files, { chat: NOTES_KEY, files: contents.map(({ id }) => [`f${id}`, id]) }),
    await jsonRecord(RecordType.Speech, { speech: contents.slice(0, 1).map(({ id }) => [id, SPEECH]) }),
  ],
  contents,
});

// What writing it gives, and how many contents were lost.
const write = async (contents: CollectedContent[]) => {
  const parts: Bytes[] = [];
  const sink: ByteSink = {
    write: (bytes) => {
      parts.push(bytes);

      return Promise.resolve();
    },
    close: () => Promise.resolve(),
    abort: () => undefined,
  };
  let done = 0;

  const lost = await writeBackup(sink, PASSWORD, await makeBackup(contents), null, (now) => {
    expect(now).toBeGreaterThanOrEqual(done);
    done = now;
  }, SIGNAL);

  return { file: new Uint8Array(await new Blob(parts).arrayBuffer()), lost };
};

const open = (file: Bytes, key: CryptoKey) => openRecords(new Blob([file]), key);

// Everything after the text: the contents by their numbers, whole, and which were lost.
const readAll = async (file: Bytes, key: CryptoKey, wanted = (id: number) => id >= 0) => {
  const records = await open(file, key);

  await skipText(records, SIGNAL);

  const parts = readParts(records, { content: wanted, mapPiece: () => false });
  const contents = new Map<number, Bytes[]>();
  const lost: number[] = [];
  let id = -1;

  const result = () => ({
    contents: new Map([...contents].map(([number, pieces]) => [number, Buffer.concat(pieces)])),
    lost,
  });

  try {
    for (let part = await parts.next(); part; part = await parts.next()) {
      if (part.type === RecordType.Content) {
        ({ id } = part);
        contents.set(id, []);
      } else if (part.type === RecordType.Lost) {
        lost.push(part.id);
      } else if (part.type === RecordType.Chunk && part.bytes) {
        contents.get(id)?.push(await part.bytes);
      }
    }
  } catch (err) {
    return { ...result(), failed: String(err) };
  }

  return { ...result(), failed: null };
};

describe('a backup file', () => {
  let file: Bytes;
  let key: CryptoKey;

  beforeAll(async () => {
    ({ file } = await write([content(2, BIG), content(0, SMALL), content(1, TEXT, true)]));
    ({ key } = await readBackupPreview(new Blob([file]), PASSWORD));
  });

  it('has all the text first, then the contents, then the end', () => {
    const { Info, Page, Pins, Files, Speech, Contents, TextEnd, Content, Chunk, ZippedChunk, End } = RecordType;

    expect(backupRecords(file).map(({ type }) => type)).toEqual([
      Info,
      Page,
      Page,
      Pins,
      Files,
      Speech,
      Contents,
      TextEnd,
      Content,
      Chunk,
      Chunk,
      Chunk,
      Content,
      Chunk,
      Content,
      ZippedChunk,
      End,
    ]);
  });

  it('opens only with its password', async () => {
    await expect(readBackupPreview(new Blob([file]), 'another')).rejects.toThrow('errors.wrongPassword');
    expect((await readBackupPreview(new Blob([file]), PASSWORD)).info.id).toBe('backup-0123456789');
  });

  it('gives back what was put in', async () => {
    const read = await readText(await open(file, key), () => undefined, SIGNAL);

    expect(read.messages.get(NOTES_KEY)?.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(read.pins.get(NOTES_KEY)).toEqual({ mine: ['a'], shared: undefined });
    expect(read.files.get(NOTES_KEY)?.get('f2')).toBe(2);
    expect(read.contents.get(2)).toEqual({ id: 2, size: BIG.length, hash: HASH });
    expect([...read.speech]).toEqual([[2, SPEECH]]);

    const { contents, failed } = await readAll(file, key);

    expect(failed).toBeNull();
    expect([...contents.keys()]).toEqual([2, 0, 1]);
    expect(contents.get(2)?.equals(BIG)).toBe(true);
    expect(contents.get(0)?.equals(SMALL)).toBe(true);
    expect(contents.get(1)?.equals(TEXT)).toBe(true);
  });

  it('gives only the contents asked for', async () => {
    const { contents, failed } = await readAll(file, key, id => id === 0);

    expect(failed).toBeNull();
    expect([...contents].map(([id, bytes]) => [id, bytes.length])).toEqual([[2, 0], [0, SMALL.length], [1, 0]]);
  });

  it('cut anywhere in its text, is refused', async () => {
    const records = backupRecords(file);
    const textEnd = records.findIndex(({ type }) => type === RecordType.TextEnd);

    for (const { start, end } of records.slice(0, textEnd + 1)) {
      for (const at of [start, start + 3, end - 1]) {
        const records = await open(file.slice(0, at), key);

        await expect(readText(records, () => undefined, SIGNAL)).rejects.toThrow('errors.backupDamaged');
      }
    }
  });

  it('cut anywhere after its text, gives its text and the contents before the cut, and says so', async () => {
    const records = backupRecords(file);
    const textEnd = records.findIndex(({ type }) => type === RecordType.TextEnd);

    for (const { start, end } of records.slice(textEnd + 1)) {
      for (const at of [start, start + 3, end - 1]) {
        const cut = file.slice(0, at);

        await expect(readText(await open(cut, key), () => undefined, SIGNAL)).resolves.toBeTruthy();

        const { contents, failed } = await readAll(cut, key);

        expect(failed).toContain('errors.backupDamaged');

        const whole = [[2, BIG], [0, SMALL], [1, TEXT]] as const;
        const before = whole.filter((_, i) => {
          const next = records.filter(({ type }) => type === RecordType.Content || type === RecordType.End)[i + 1];

          return next.start <= at;
        });

        before.forEach(([id, bytes]) => expect(contents.get(id)?.equals(bytes)).toBe(true));
      }
    }
  });

  it('changed anywhere in its text, is refused', async () => {
    const records = backupRecords(file);
    const textEnd = records.findIndex(({ type }) => type === RecordType.TextEnd);

    for (const { start, end } of records.slice(0, textEnd + 1)) {
      for (const at of [start, start + 4, start + 5, end - 1]) {
        const changed = file.slice();

        changed[at] ^= 1;
        await expect((async () => readText(await open(changed, key), () => undefined, SIGNAL))()).rejects.toThrow();
      }
    }
  });

  it('with records in another order, or one left out, is refused', async () => {
    const records = backupRecords(file);

    const piece = (i: number) => file.slice(records[i].start, records[i].end);

    const joined = async (order: number[]) => new Uint8Array(await new Blob([
      file.slice(0, records[0].start),
      ...order.map(piece),
      file.slice(records[order.length].start),
    ]).arrayBuffer());

    // The two pages of the same size and type, and one page missing.
    for (const bad of [await joined([0, 2, 1]), await joined([0, 1, 1])]) {
      await expect((async () => readText(await open(bad, key), () => undefined, SIGNAL))()).rejects.toThrow();
    }

    const left = new Uint8Array(await new Blob([file.slice(0, records[1].start), file.slice(records[2].start)])
      .arrayBuffer());

    await expect((async () => readText(await open(left, key), () => undefined, SIGNAL))()).rejects.toThrow();
  });

  it('with bytes after its end, says so', async () => {
    const longer = new Uint8Array(await new Blob([file, new Uint8Array(1)]).arrayBuffer());

    expect((await readAll(longer, key)).failed).toContain('errors.backupDamaged');
  });

  it('of another layout is not read', async () => {
    const other = file.slice();

    other[9] = BACKUP_FORMAT - 1;
    await expect(openBackup(new Blob([other]))).rejects.toThrow('errors.notBackup');
    other[9] = BACKUP_FORMAT + 1;
    await expect(openBackup(new Blob([other]))).rejects.toThrow('errors.backupNewer');
  });

  it('leaves out a content that can\'t be read halfway, and has all the others', async () => {
    const broken: CollectedContent = {
      ...content(5, BIG),
      read: n => (n === 1 ? Promise.reject(new Error('Unreadable')) : Promise.resolve(BIG.slice(0, FILE_CHUNK))),
    };
    const { file: made, lost } = await write([content(0, SMALL), broken, content(1, TEXT), content(2, BIG)]);
    const { key: madeKey } = await readBackupPreview(new Blob([made]), PASSWORD);
    const read = await readAll(made, madeKey);

    expect(lost).toBe(1);
    expect(read.failed).toBeNull();
    expect(read.lost).toEqual([5]);
    expect(read.contents.get(0)?.equals(SMALL)).toBe(true);
    expect(read.contents.get(1)?.equals(TEXT)).toBe(true);
    expect(read.contents.get(2)?.equals(BIG)).toBe(true);
  });

  it('prepares only a few pieces ahead', async () => {
    let made = 0;
    let written = 0;
    let most = 0;
    const many: CollectedContent = {
      ...content(0, bytesOf(1, 1)),
      size: 20 * FILE_CHUNK,
      read: () => {
        made += 1;
        most = Math.max(most, made - written);

        return Promise.resolve(new Uint8Array(FILE_CHUNK));
      },
    };
    const sink: ByteSink = {
      write: async (bytes) => {
        await new Promise(resolve => setTimeout(resolve, 2));
        written += bytes.length > FILE_CHUNK ? 1 : 0;
      },
      close: () => Promise.resolve(),
      abort: () => undefined,
    };

    await writeBackup(sink, PASSWORD, await makeBackup([many]), null, () => undefined, SIGNAL);
    expect(written).toBe(20);
    expect(most).toBeLessThanOrEqual(PIECES_AHEAD + 1);
    expect(most).toBeGreaterThan(1);
  });
});

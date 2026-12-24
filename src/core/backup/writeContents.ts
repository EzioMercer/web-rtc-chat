import { MIN_FILE_SAVING } from '../compression/config.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { ahead } from './ahead.ts';
import { PIECES_AHEAD } from './config.ts';
import type { createBackupWriter } from './createBackupWriter.ts';
import { jsonRecord } from './jsonRecord.ts';
import type { CollectedContent } from './numberContents.ts';
import { RecordType } from './RecordType.ts';
import type { ContentRecord } from './types.ts';
import { zipBytes } from './zipBytes.ts';

type Writer = Awaited<ReturnType<typeof createBackupWriter>>;

// A record made ahead: where it goes, whose content it is, and `frame`: null when that content couldn't be read.
type Made = { at: number; index: number; size: number; frame: Uint8Array<ArrayBuffer> | null };

// The files' bytes: each content is announced, then its pieces follow, zipped when that helps. A few pieces are read,
// zipped and encrypted at once (see ahead) while one is written. One that can't be read is marked as lost and the rest
// goes on: a damaged file must not take the whole backup with it. Resolves with how many were lost.
export const writeContents = async (
  writer: Writer,
  contents: CollectedContent[],
  onWork: (work: number) => void,
  signal: AbortSignal,
): Promise<number> => {
  const start = async (at: number, index: number): Promise<Made> => {
    const record: ContentRecord = { id: contents[index].id };
    const { type, plain } = await jsonRecord(RecordType.Content, record);

    return { at, index, size: 0, frame: await writer.seal(at, type, plain) };
  };

  const piece = async (at: number, index: number, n: number): Promise<Made> => {
    const { read, zip } = contents[index];
    const bytes = await read(n).catch((err: unknown) => {
      console.warn('A file could not be read for the backup', err);

      return null;
    });

    if (!bytes) {
      return { at, index, size: 0, frame: null };
    }

    const zipped = zip ? await zipBytes(bytes) : null;
    const helps = zipped !== null && zipped.length <= bytes.length * (1 - MIN_FILE_SAVING);

    return {
      at,
      index,
      size: bytes.length,
      frame: await writer.seal(at, helps ? RecordType.ZippedChunk : RecordType.Chunk, helps ? zipped : bytes),
    };
  };

  // Writes the contents from `first` on; resolves with the one that couldn't be read, or null once all are written.
  const writeFrom = async (first: number): Promise<{ at: number; index: number } | null> => {
    let index = first;
    // The next piece of contents[index]; -1: it isn't announced yet.
    let n = -1;

    const made = ahead(PIECES_AHEAD, () => {
      while (index < contents.length && n >= Math.ceil(contents[index].size / FILE_CHUNK)) {
        index += 1;
        n = -1;
      }

      if (index >= contents.length) {
        return null;
      }

      n += 1;

      return n === 0 ? start(writer.place(), index) : piece(writer.place(), index, n - 1);
    });

    for (let next = await made.next(); next; next = await made.next()) {
      signal.throwIfAborted();

      if (!next.frame) {
        return next;
      }

      await writer.write(next.frame);
      onWork(next.size);
    }

    return null;
  };

  let count = 0;

  for (let lost = await writeFrom(0); lost; lost = await writeFrom(lost.index + 1)) {
    const record: ContentRecord = { id: contents[lost.index].id };

    // What was made ahead of it goes: its places are free again.
    writer.goBack(lost.at);
    await writer.json(RecordType.Lost, record);
    count += 1;
  }

  return count;
};

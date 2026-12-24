import { AppError } from '../i18n/AppError.ts';
import { ahead } from './ahead.ts';
import { DAMAGED, MAX_RECORD_BYTES, PIECES_AHEAD } from './config.ts';
import type { RecordReader } from './createRecordReader.ts';
import { RecordType } from './RecordType.ts';
import type { ContentRecord, EndRecord, MapPieceRecord, MapRecord } from './types.ts';
import { unzipBytes } from './unzipBytes.ts';
import { validMapPiece } from './validMapPiece.ts';

export type BackupPart =
  | { type: RecordType.Content; id: number; wanted: boolean }
  | { type: RecordType.Lost; id: number }
  | { type: RecordType.Map; build: string | undefined }
  | { type: RecordType.MapPiece; piece: MapPieceRecord }
  // A piece of the content or map piece announced last; null when it isn't wanted.
  | { type: RecordType.Chunk; bytes: Promise<Uint8Array<ArrayBuffer>> | null };

const contentId = (record: Partial<ContentRecord>): number => {
  if (!Number.isSafeInteger(record.id)) {
    throw new AppError(DAMAGED);
  }

  return record.id as number;
};

// What follows the text in a backup, part by part: `next` gives the next one, or null after the last. The pieces of
// what is wanted (`wants`, asked with each content's number and each map piece's name) are decrypted a few at a time
// (see ahead); the others are only stepped over.
export const readParts = (
  records: RecordReader,
  wants: { content: (id: number) => boolean; mapPiece: (piece: MapPieceRecord) => boolean },
) => {
  let wanted = false;
  let ended = false;
  // One record after another is read; only decrypting pieces goes side by side.
  let reading: Promise<unknown> = Promise.resolve();

  const read = async (): Promise<BackupPart | null> => {
    if (ended) {
      return null;
    }

    const before = records.count();
    const record = await records.next();

    switch (record.type) {
      case RecordType.Content: {
        const id = contentId(await record.json<ContentRecord>());

        wanted = wants.content(id);

        return { type: record.type, id, wanted };
      }
      case RecordType.Lost:
        wanted = false;

        return { type: record.type, id: contentId(await record.json<ContentRecord>()) };
      case RecordType.Map: {
        const { build } = await record.json<MapRecord>();

        wanted = false;

        return { type: record.type, build: typeof build === 'string' ? build : undefined };
      }
      case RecordType.MapPiece: {
        const piece = validMapPiece(await record.json<MapPieceRecord>());

        wanted = wants.mapPiece(piece);

        return { type: record.type, piece };
      }
      case RecordType.Chunk:
      case RecordType.ZippedChunk: {
        const zipped = record.type === RecordType.ZippedChunk;
        const bytes = wanted
          ? record.bytes().then(plain => (zipped ? unzipBytes(plain, MAX_RECORD_BYTES) : plain))
          : null;

        // One that fails is told when its turn comes, not before.
        bytes?.catch(() => undefined);

        return { type: RecordType.Chunk, bytes };
      }
      case RecordType.End:
        // Nothing may follow the end.
        if ((await record.json<EndRecord>()).records !== before || !await records.ended()) {
          throw new AppError(DAMAGED);
        }

        ended = true;

        return null;
      default:
        throw new AppError(DAMAGED);
    }
  };

  return ahead(PIECES_AHEAD, () => {
    const part = reading.then(read);

    reading = part;
    part.catch(() => undefined);

    return part;
  });
};

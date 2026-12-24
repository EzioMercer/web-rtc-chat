import { unsealBytes } from '../crypto/unsealBytes.ts';
import { DAMAGED, MAX_RECORD_BYTES } from './config.ts';
import type { createByteReader } from './createByteReader.ts';
import { recordContext } from './recordContext.ts';
import { RecordType } from './RecordType.ts';
import { unzipBytes } from './unzipBytes.ts';
import { AppError } from '../i18n/AppError.ts';

// A record as read: `bytes` and `json` decrypt it (and throw if anything in it, its type or its place was changed).
export type BackupRecord = {
  type: RecordType;
  bytes: () => Promise<Uint8Array<ArrayBuffer>>;
  json: <T>() => Promise<T>;
};

// Reads the records after the header, one by one. A file cut short, or a record that can't be one, throws.
export const createRecordReader = (reader: ReturnType<typeof createByteReader>, key: CryptoKey) => {
  let seq = 0;

  const next = async (): Promise<BackupRecord> => {
    const head = await reader.read(5);
    const type = head?.[0] as RecordType;
    const length = head ? new DataView(head.buffer).getUint32(1) : 0;
    const sealed = head && length <= MAX_RECORD_BYTES && RecordType[type] !== undefined
      ? await reader.read(length)
      : null;

    if (!sealed) {
      throw new AppError(DAMAGED);
    }

    const at = seq;

    seq += 1;

    const bytes = () => unsealBytes(key, sealed, recordContext(at, type)).catch(() => {
      throw new AppError(DAMAGED);
    });

    return {
      type,
      bytes,
      json: async <T>() => {
        const plain = await bytes();

        try {
          return JSON.parse(new TextDecoder().decode(await unzipBytes(plain))) as T;
        } catch {
          throw new AppError(DAMAGED);
        }
      },
    };
  };

  return {
    next,
    count: () => seq,
    // Bytes of the file read so far.
    position: reader.position,
    // Whether the file ends here.
    ended: async () => await reader.read(1) === null,
    cancel: reader.cancel,
  };
};

export type RecordReader = ReturnType<typeof createRecordReader>;

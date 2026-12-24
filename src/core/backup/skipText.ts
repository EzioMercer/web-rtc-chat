import { AppError } from '../i18n/AppError.ts';
import { DAMAGED } from './config.ts';
import type { RecordReader } from './createRecordReader.ts';
import { RecordType } from './RecordType.ts';
import type { EndRecord } from './types.ts';

// Steps over the text of a backup whose text is here already, up to the mark where it ends (see writeText).
export const skipText = async (records: RecordReader, signal: AbortSignal) => {
  while (true) {
    const before = records.count();
    const record = await records.next();

    signal.throwIfAborted();

    if (record.type === RecordType.End || record.type === RecordType.Content) {
      throw new AppError(DAMAGED);
    }

    if (record.type === RecordType.TextEnd) {
      if ((await record.json<EndRecord>()).records !== before) {
        throw new AppError(DAMAGED);
      }

      return;
    }
  }
};

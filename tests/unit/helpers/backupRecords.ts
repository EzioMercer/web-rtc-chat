import { MAGIC } from '../../../src/core/backup/config.ts';
import type { RecordType } from '../../../src/core/backup/RecordType.ts';

// The records of a backup file: each one's type and where its bytes are (its type and length first).
export const backupRecords = (file: Uint8Array<ArrayBuffer>) => {
  const view = new DataView(file.buffer);
  const records: { type: RecordType; start: number; end: number }[] = [];

  for (let at = MAGIC.length + 6 + view.getUint32(MAGIC.length + 2); at < file.length;) {
    const end = at + 5 + view.getUint32(at + 1);

    records.push({ type: file[at] as RecordType, start: at, end });
    at = end;
  }

  return records;
};

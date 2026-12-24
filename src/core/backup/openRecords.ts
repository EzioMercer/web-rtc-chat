import { createRecordReader, type RecordReader } from './createRecordReader.ts';
import { openBackup } from './openBackup.ts';

// Opens a backup's records from the first, with its key (see readBackupPreview).
export const openRecords = async (file: Blob, key: CryptoKey): Promise<RecordReader> => (
  createRecordReader((await openBackup(file)).reader, key)
);

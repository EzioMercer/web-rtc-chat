import { createRecordReader } from './createRecordReader.ts';
import { openBackup } from './openBackup.ts';
import { readHead } from './readHead.ts';
import { unlockBackupKey } from './unlockBackupKey.ts';

// Opens a backup with its password and reads what it contains (the start of the file only): enough to choose what
// to restore. The key is reused for the restore itself.
export const readBackupPreview = async (file: Blob, password: string) => {
  const { header, reader } = await openBackup(file);

  try {
    const key = await unlockBackupKey(header, password);

    return { key, ...await readHead(createRecordReader(reader, key)) };
  } finally {
    reader.cancel();
  }
};

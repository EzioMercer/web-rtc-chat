import { IDB_DATA_NAME, IDB_FILES_NAME } from './config.ts';
import { deleteIdb } from './deleteIdb.ts';

// Deletes the IndexedDB engine's database and the files' one.
export const wipeIdb = async (): Promise<void> => {
  await deleteIdb(IDB_DATA_NAME);
  await deleteIdb(IDB_FILES_NAME);
};

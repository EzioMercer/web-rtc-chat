import { IDB_DATA_NAME, IDB_FILES_NAME } from './config.ts';
import { deleteIdb } from './deleteIdb.ts';

// Deletes what is kept in IndexedDB where there is no file storage: SQLite's file and the files' pieces.
export const wipeIdb = async (): Promise<void> => {
  await deleteIdb(IDB_DATA_NAME);
  await deleteIdb(IDB_FILES_NAME);
};

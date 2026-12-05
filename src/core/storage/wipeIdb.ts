import { IDB_DATA_NAME, IDB_FILES_NAME } from './config.ts';

const remove = (name: string): Promise<void> => new Promise((resolve, reject) => {
  const request = indexedDB.deleteDatabase(name);

  request.onsuccess = () => resolve();
  request.onerror = () => reject(request.error);
});

// Deletes the IndexedDB engine's database and the files' one. Open connections are asked to let go first (see
// idbEngine and fileOps).
export const wipeIdb = async (): Promise<void> => {
  await remove(IDB_DATA_NAME);
  await remove(IDB_FILES_NAME);
};

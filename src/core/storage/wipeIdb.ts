import { IDB_DATA_NAME } from './config.ts';

// Deletes the IndexedDB engine's database. Open connections are asked to let go first (see idbEngine).
export const wipeIdb = (): Promise<void> => new Promise((resolve, reject) => {
  const request = indexedDB.deleteDatabase(IDB_DATA_NAME);

  request.onsuccess = () => resolve();
  request.onerror = () => reject(request.error);
});

// Opens one of the app's IndexedDB databases, made with one empty store when it isn't there. `onLost`: deleting the
// database (see wipeIdb) waits for this connection, so it was let go.
export const openIdb = (name: string, store: string, onLost: () => void): Promise<IDBDatabase> => (
  new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);

    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => {
      const db = request.result;

      db.onversionchange = () => {
        db.close();
        onLost();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  })
);

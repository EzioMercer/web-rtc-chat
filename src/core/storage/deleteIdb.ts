// Deletes one of the app's IndexedDB databases. Open connections are asked to let go first (see openIdb).
export const deleteIdb = (name: string): Promise<void> => new Promise((resolve, reject) => {
  const request = indexedDB.deleteDatabase(name);

  request.onsuccess = () => resolve();
  request.onerror = () => reject(request.error);
});
